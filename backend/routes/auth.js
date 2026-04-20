/**
 * Auth Routes
 * User registration, login, and management
 */

const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { body, validationResult } = require('express-validator');
const { generateToken } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// Register new user
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('tenantName').optional().trim()
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { email, password, firstName, lastName, tenantName } = req.body;
    const db = req.db;

    // Check if user already exists in any tenant
    const existingUser = db.get('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser) {
      return res.status(409).json({ error: 'User already exists' });
    }

    // Create or get tenant
    let tenantId;
    if (tenantName) {
      const existingTenant = db.get('SELECT id FROM tenants WHERE name = ?', [tenantName]);
      if (existingTenant) {
        tenantId = existingTenant.id;
      } else {
        tenantId = uuidv4();
        db.run(
          'INSERT INTO tenants (id, name, plan, status) VALUES (?, ?, ?, ?)',
          [tenantId, tenantName, 'free', 'active']
        );
      }
    } else {
      // Use default tenant
      tenantId = 'default';
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create user
    const userId = uuidv4();
    db.run(
      'INSERT INTO users (id, tenant_id, email, password_hash, first_name, last_name, role, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, tenantId, email, passwordHash, firstName || null, lastName || null, 'admin', 'active']
    );

    // Create tenant config
    db.run(
      'INSERT OR IGNORE INTO tenant_configs (tenant_id) VALUES (?)',
      [tenantId]
    );

    // Generate token
    const token = generateToken({
      userId,
      email,
      tenantId,
      role: 'admin'
    });

    logger.info(`User registered: ${email} in tenant ${tenantId}`);

    res.status(201).json({
      token,
      user: {
        id: userId,
        email,
        firstName: firstName || null,
        lastName: lastName || null,
        role: 'admin',
        tenantId
      }
    });
  } catch (error) {
    next(error);
  }
});

// Login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').exists()
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { email, password } = req.body;
    const db = req.db;

    // Find user
    const user = db.get(
      'SELECT u.*, t.name as tenant_name FROM users u JOIN tenants t ON u.tenant_id = t.id WHERE u.email = ? AND u.status = ?',
      [email, 'active']
    );

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    db.run('UPDATE users SET last_login = ? WHERE id = ?', [new Date().toISOString(), user.id]);

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      tenantId: user.tenant_id,
      role: user.role
    });

    logger.info(`User logged in: ${email}`);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        tenantId: user.tenant_id,
        tenantName: user.tenant_name
      }
    });
  } catch (error) {
    next(error);
  }
});

// Get current user
router.get('/me', async (req, res, next) => {
  try {
    const db = req.db;
    const userId = req.user.id;

    const user = db.get(
      'SELECT id, email, first_name, last_name, role, tenant_id, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    next(error);
  }
});

// Update current user
router.patch('/me', async (req, res, next) => {
  try {
    const db = req.db;
    const userId = req.user.id;
    const { firstName, lastName, email } = req.body;

    const updates = {};
    if (firstName !== undefined) updates.first_name = firstName;
    if (lastName !== undefined) updates.last_name = lastName;
    if (email !== undefined) updates.email = email;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const success = db.update('users', userId, updates);
    
    if (!success) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'Profile updated successfully' });
  } catch (error) {
    next(error);
  }
});

// Change password
router.post('/change-password', [
  body('currentPassword').exists(),
  body('newPassword').isLength({ min: 6 })
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const db = req.db;
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    const user = db.get('SELECT password_hash FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const validPassword = await bcrypt.compare(currentPassword, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);
    db.run('UPDATE users SET password_hash = ? WHERE id = ?', [newPasswordHash, userId]);

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
