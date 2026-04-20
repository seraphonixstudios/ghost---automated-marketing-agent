/**
 * Lead Routes
 * Lead management with scoring and tagging
 */

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const logger = require('../utils/logger');

const router = express.Router();

// Get all leads
router.get('/', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { status, source, tag, search, minScore, maxScore, limit = 50, offset = 0, sortBy = 'created_at', sortOrder = 'desc' } = req.query;

    let where = '';
    const params = [];

    if (status) {
      where += ' AND status = ?';
      params.push(status);
    }

    if (source) {
      where += ' AND source = ?';
      params.push(source);
    }

    if (search) {
      where += ' AND (email LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR company LIKE ?)';
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    if (minScore) {
      where += ' AND score >= ?';
      params.push(parseInt(minScore));
    }

    if (maxScore) {
      where += ' AND score <= ?';
      params.push(parseInt(maxScore));
    }

    // Handle tag filtering with JOIN
    let sql = `SELECT l.* FROM leads l WHERE l.tenant_id = ?`;
    const queryParams = [tenantId];

    if (tag) {
      sql = `SELECT l.* FROM leads l 
             JOIN lead_tags lt ON l.id = lt.lead_id 
             JOIN tags t ON lt.tag_id = t.id 
             WHERE l.tenant_id = ? AND t.name = ?`;
      queryParams.push(tag);
    }

    if (where) {
      sql += where;
      queryParams.push(...params);
    }

    sql += ` ORDER BY l.${sortBy} ${sortOrder.toUpperCase()}`;
    sql += ` LIMIT ? OFFSET ?`;
    queryParams.push(parseInt(limit), parseInt(offset));

    const leads = db.all(sql, queryParams);

    // Get tags for each lead
    const enriched = leads.map(lead => {
      const tags = db.all(
        `SELECT t.id, t.name, t.color FROM tags t
         JOIN lead_tags lt ON t.id = lt.tag_id
         WHERE lt.lead_id = ?`,
        [lead.id]
      );
      return {
        ...lead,
        tags: tags || [],
        custom_fields: JSON.parse(lead.custom_fields || '{}')
      };
    });

    const total = db.countForTenant('leads', tenantId, where || undefined, params);

    res.json({
      leads: enriched,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    next(error);
  }
});

// Get single lead
router.get('/:id', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;

    const lead = db.get(
      'SELECT * FROM leads WHERE id = ? AND tenant_id = ?',
      [id, tenantId]
    );

    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    // Get tags
    const tags = db.all(
      `SELECT t.id, t.name, t.color FROM tags t
       JOIN lead_tags lt ON t.id = lt.tag_id
       WHERE lt.lead_id = ?`,
      [id]
    );

    // Get activities
    const activities = db.all(
      'SELECT * FROM lead_activities WHERE lead_id = ? ORDER BY created_at DESC LIMIT 50',
      [id]
    );

    // Get email history
    const emails = db.all(
      'SELECT * FROM email_logs WHERE lead_id = ? ORDER BY created_at DESC LIMIT 20',
      [id]
    );

    res.json({
      lead: {
        ...lead,
        tags: tags || [],
        custom_fields: JSON.parse(lead.custom_fields || '{}'),
        activities: activities.map(a => ({
          ...a,
          metadata: JSON.parse(a.metadata || '{}')
        })),
        emails
      }
    });
  } catch (error) {
    next(error);
  }
});

// Create lead
router.post('/', [
  body('email').isEmail().normalizeEmail(),
  body('firstName').optional().trim(),
  body('lastName').optional().trim()
], (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const db = req.db;
    const tenantId = req.tenantId;

    const {
      email,
      firstName,
      lastName,
      company,
      phone,
      title,
      source,
      status = 'new',
      score = 0,
      customFields = {}
    } = req.body;

    // Check for duplicate email
    const existing = db.get(
      'SELECT id FROM leads WHERE email = ? AND tenant_id = ?',
      [email, tenantId]
    );

    if (existing) {
      return res.status(409).json({ error: 'Lead with this email already exists' });
    }

    const id = uuidv4();
    const now = new Date().toISOString();

    db.run(
      `INSERT INTO leads (id, tenant_id, email, first_name, last_name, company, phone, title, source, status, score, custom_fields, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, tenantId, email, firstName || null, lastName || null, company || null, phone || null, title || null, source || null, status, score, JSON.stringify(customFields), now, now]
    );

    // Log activity
    db.run(
      'INSERT INTO lead_activities (id, lead_id, tenant_id, type, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), id, tenantId, 'created', 'Lead created', now]
    );

    logger.info(`Lead created: ${email} (${id}) in tenant ${tenantId}`);

    res.status(201).json({
      lead: {
        id,
        tenant_id: tenantId,
        email,
        first_name: firstName,
        last_name: lastName,
        company,
        phone,
        title,
        source,
        status,
        score,
        custom_fields: customFields,
        created_at: now,
        updated_at: now
      }
    });
  } catch (error) {
    next(error);
  }
});

// Bulk create leads
router.post('/bulk', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { leads } = req.body;

    if (!Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ error: 'Leads array is required' });
    }

    const results = { created: [], errors: [] };

    db.transaction(() => {
      for (const leadData of leads) {
        try {
          const { email, firstName, lastName, company, phone, source } = leadData;

          if (!email) {
            results.errors.push({ email: email || 'unknown', error: 'Email is required' });
            continue;
          }

          // Check for duplicate
          const existing = db.get(
            'SELECT id FROM leads WHERE email = ? AND tenant_id = ?',
            [email, tenantId]
          );

          if (existing) {
            results.errors.push({ email, error: 'Lead already exists' });
            continue;
          }

          const id = uuidv4();
          const now = new Date().toISOString();

          db.run(
            `INSERT INTO leads (id, tenant_id, email, first_name, last_name, company, phone, source, status, score, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, tenantId, email, firstName || null, lastName || null, company || null, phone || null, source || 'import', 'new', 0, now, now]
          );

          results.created.push({ id, email });
        } catch (err) {
          results.errors.push({ email: leadData.email || 'unknown', error: err.message });
        }
      }
    })();

    logger.info(`Bulk leads import: ${results.created.length} created, ${results.errors.length} errors`);

    res.json({
      message: `Created ${results.created.length} leads, ${results.errors.length} errors`,
      results
    });
  } catch (error) {
    next(error);
  }
});

// Update lead
router.patch('/:id', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;

    const {
      email,
      firstName,
      lastName,
      company,
      phone,
      title,
      source,
      status,
      score,
      customFields
    } = req.body;

    const updates = {};
    if (email !== undefined) updates.email = email;
    if (firstName !== undefined) updates.first_name = firstName;
    if (lastName !== undefined) updates.last_name = lastName;
    if (company !== undefined) updates.company = company;
    if (phone !== undefined) updates.phone = phone;
    if (title !== undefined) updates.title = title;
    if (source !== undefined) updates.source = source;
    if (status !== undefined) updates.status = status;
    if (score !== undefined) updates.score = score;
    if (customFields !== undefined) updates.custom_fields = JSON.stringify(customFields);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const success = db.update('leads', id, updates, tenantId);

    if (!success) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    // Log activity
    const changes = Object.keys(updates).join(', ');
    db.run(
      'INSERT INTO lead_activities (id, lead_id, tenant_id, type, description, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [uuidv4(), id, tenantId, 'updated', `Updated fields: ${changes}`, new Date().toISOString()]
    );

    res.json({ message: 'Lead updated successfully' });
  } catch (error) {
    next(error);
  }
});

// Delete lead
router.delete('/:id', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;

    const success = db.delete('leads', id, tenantId);

    if (!success) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    logger.info(`Lead deleted: ${id}`);

    res.json({ message: 'Lead deleted successfully' });
  } catch (error) {
    next(error);
  }
});

// Add tag to lead
router.post('/:id/tags', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;
    const { tagId } = req.body;

    // Check lead exists
    const lead = db.get('SELECT id FROM leads WHERE id = ? AND tenant_id = ?', [id, tenantId]);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    // Check tag exists
    const tag = db.get('SELECT id FROM tags WHERE id = ? AND tenant_id = ?', [tagId, tenantId]);
    if (!tag) {
      return res.status(404).json({ error: 'Tag not found' });
    }

    // Add tag
    db.run(
      'INSERT OR IGNORE INTO lead_tags (lead_id, tag_id, tenant_id) VALUES (?, ?, ?)',
      [id, tagId, tenantId]
    );

    res.json({ message: 'Tag added successfully' });
  } catch (error) {
    next(error);
  }
});

// Remove tag from lead
router.delete('/:id/tags/:tagId', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id, tagId } = req.params;

    db.run(
      'DELETE FROM lead_tags WHERE lead_id = ? AND tag_id = ? AND tenant_id = ?',
      [id, tagId, tenantId]
    );

    res.json({ message: 'Tag removed successfully' });
  } catch (error) {
    next(error);
  }
});

// Update lead score
router.post('/:id/score', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;
    const { score, reason } = req.body;

    if (typeof score !== 'number') {
      return res.status(400).json({ error: 'Score must be a number' });
    }

    const success = db.update('leads', id, { score }, tenantId);

    if (!success) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    // Log activity
    db.run(
      'INSERT INTO lead_activities (id, lead_id, tenant_id, type, description, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [uuidv4(), id, tenantId, 'score_changed', reason || `Score updated to ${score}`, JSON.stringify({ newScore: score }), new Date().toISOString()]
    );

    res.json({ message: 'Score updated successfully', score });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
