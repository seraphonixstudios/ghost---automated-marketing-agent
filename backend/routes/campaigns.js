/*
 * Campaign Routes
 * Full CRUD for marketing campaigns
 */

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const logger = require('../utils/logger');

const router = express.Router();

// Get all campaigns
router.get('/', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { status, type, search, limit = 50, offset = 0 } = req.query;

    let where = '';
    const params = [];

    if (status) {
      where += ' AND status = ?';
      params.push(status);
    }

    if (type) {
      where += ' AND type = ?';
      params.push(type);
    }

    if (search) {
      where += ' AND (name LIKE ? OR description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    const campaigns = db.getAllForTenant('campaigns', tenantId, {
      where: where || undefined,
      params,
      limit: parseInt(limit),
      offset: parseInt(offset),
      orderBy: 'updated_at DESC'
    });

    // Get sequence counts for each campaign
    const enriched = campaigns.map(campaign => {
      const count = db.get(
        'SELECT COUNT(*) as count FROM sequences WHERE campaign_id = ?',
        [campaign.id]
      );
      return {
        ...campaign,
        sequenceCount: count ? count.count : 0
      };
    });

    const total = db.countForTenant('campaigns', tenantId, where || undefined, params);

    res.json({
      campaigns: enriched,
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

// Get single campaign
router.get('/:id', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;

    const campaign = db.get(
      'SELECT * FROM campaigns WHERE id = ? AND tenant_id = ?',
      [id, tenantId]
    );

    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    // Get associated sequences
    const sequences = db.all(
      'SELECT * FROM sequences WHERE campaign_id = ? AND tenant_id = ? ORDER BY created_at',
      [id, tenantId]
    );

    res.json({
      campaign: {
        ...campaign,
        sequences
      }
    });
  } catch (error) {
    next(error);
  }
});

// Create campaign
router.post('/', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('type').optional().isIn(['email', 'social', 'sms', 'multi']),
  body('status').optional().isIn(['draft', 'active', 'paused', 'completed'])
], (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const db = req.db;
    const tenantId = req.tenantId;
    const userId = req.user.id;

    const {
      name,
      description,
      type = 'email',
      status = 'draft',
      goal,
      targetAudience,
      budget,
      startDate,
      endDate,
      settings = {}
    } = req.body;

    const id = uuidv4();
    const now = new Date().toISOString();

    db.run(
      `INSERT INTO campaigns (id, tenant_id, name, description, type, status, goal, target_audience, budget, start_date, end_date, settings, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, tenantId, name, description || null, type, status, goal || null, targetAudience || null, budget || null, startDate || null, endDate || null, JSON.stringify(settings), userId, now, now]
    );

    logger.info(`Campaign created: ${name} (${id}) in tenant ${tenantId}`);

    res.status(201).json({
      campaign: {
        id,
        tenant_id: tenantId,
        name,
        description,
        type,
        status,
        goal,
        target_audience: targetAudience,
        budget,
        start_date: startDate,
        end_date: endDate,
        settings,
        created_by: userId,
        created_at: now,
        updated_at: now
      }
    });
  } catch (error) {
    next(error);
  }
});

// Update campaign
router.patch('/:id', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;

    const {
      name,
      description,
      type,
      status,
      goal,
      targetAudience,
      budget,
      startDate,
      endDate,
      settings
    } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (type !== undefined) updates.type = type;
    if (status !== undefined) updates.status = status;
    if (goal !== undefined) updates.goal = goal;
    if (targetAudience !== undefined) updates.target_audience = targetAudience;
    if (budget !== undefined) updates.budget = budget;
    if (startDate !== undefined) updates.start_date = startDate;
    if (endDate !== undefined) updates.end_date = endDate;
    if (settings !== undefined) updates.settings = JSON.stringify(settings);

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const success = db.update('campaigns', id, updates, tenantId);

    if (!success) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    logger.info(`Campaign updated: ${id}`);

    res.json({ message: 'Campaign updated successfully' });
  } catch (error) {
    next(error);
  }
});

// Delete campaign
router.delete('/:id', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;

    const success = db.delete('campaigns', id, tenantId);

    if (!success) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    logger.info(`Campaign deleted: ${id}`);

    res.json({ message: 'Campaign deleted successfully' });
  } catch (error) {
    next(error);
  }
});

// Run campaign (execute next step)
router.post('/:id/run', async (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;

    const campaign = db.get(
      'SELECT * FROM campaigns WHERE id = ? AND tenant_id = ?',
      [id, tenantId]
    );

    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    // Get pending sequences
    const sequences = db.all(
      'SELECT * FROM sequences WHERE campaign_id = ? AND tenant_id = ? AND status = ? ORDER BY created_at',
      [id, tenantId, 'active']
    );

    if (sequences.length === 0) {
      return res.json({ message: 'No active sequences to run', executed: 0 });
    }

    // Execute sequences (this would trigger email sending in production)
    const results = [];
    for (const sequence of sequences) {
      // Get sequence steps
      const steps = db.all(
        'SELECT * FROM sequence_steps WHERE sequence_id = ? AND status = ? ORDER BY step_order',
        [sequence.id, 'active']
      );

      // In a real implementation, this would schedule/send emails
      results.push({
        sequenceId: sequence.id,
        sequenceName: sequence.name,
        stepsToExecute: steps.length
      });
    }

    res.json({
      message: 'Campaign execution queued',
      campaignId: id,
      sequences: results
    });
  } catch (error) {
    next(error);
  }
});

// Get campaign analytics
router.get('/:id/analytics', (req, res, next) => {
  try {
    const db = req.db;
    const tenantId = req.tenantId;
    const { id } = req.params;

    const campaign = db.get(
      'SELECT * FROM campaigns WHERE id = ? AND tenant_id = ?',
      [id, tenantId]
    );

    if (!campaign) {
      return res.status(404).json({ error: 'Campaign not found' });
    }

    // Get email stats
    const emailStats = db.get(
      `SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent,
        SUM(CASE WHEN status = 'opened' THEN 1 ELSE 0 END) as opened,
        SUM(CASE WHEN status = 'clicked' THEN 1 ELSE 0 END) as clicked,
        SUM(CASE WHEN status = 'bounced' THEN 1 ELSE 0 END) as bounced
      FROM email_logs 
      WHERE campaign_id = ? AND tenant_id = ?`,
      [id, tenantId]
    );

    // Get daily stats
    const dailyStats = db.all(
      `SELECT 
        DATE(created_at) as date,
        COUNT(*) as count,
        status
      FROM email_logs 
      WHERE campaign_id = ? AND tenant_id = ?
      GROUP BY DATE(created_at), status
      ORDER BY date DESC
      LIMIT 30`,
      [id, tenantId]
    );

    res.json({
      campaignId: id,
      emailStats: {
        total: emailStats.total || 0,
        sent: emailStats.sent || 0,
        opened: emailStats.opened || 0,
        clicked: emailStats.clicked || 0,
        bounced: emailStats.bounced || 0,
        openRate: emailStats.sent > 0 ? Math.round((emailStats.opened / emailStats.sent) * 100) : 0,
        clickRate: emailStats.sent > 0 ? Math.round((emailStats.clicked / emailStats.sent) * 100) : 0
      },
      dailyStats
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
