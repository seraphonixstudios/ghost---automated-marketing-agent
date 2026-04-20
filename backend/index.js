/**
 * Ghost Marketing Agent - Main Server
 * Production-ready Express server with multi-tenant architecture
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const Database = require('./models/Database');
const authRoutes = require('./routes/auth');
const campaignRoutes = require('./routes/campaigns');
const leadRoutes = require('./routes/leads');
const sequenceRoutes = require('./routes/sequences');
const analyticsRoutes = require('./routes/analytics');
const aiRoutes = require('./routes/ai');
const configRoutes = require('./routes/config');
const tenantRoutes = require('./routes/tenants');
const emailRoutes = require('./routes/email');
const { errorHandler } = require('./middleware/errorHandler');
const { authenticate } = require('./middleware/auth');
const logger = require('./utils/logger');
const scheduler = require('./services/scheduler');

const app = express();
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Stricter rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many authentication attempts, please try again later.' }
});

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID']
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression
app.use(compression());

// Logging
app.use(morgan(NODE_ENV === 'development' ? 'dev' : 'combined', {
  stream: { write: message => logger.info(message.trim()) }
}));

// Initialize database
const db = new Database();
app.locals.db = db;

// Make db available to routes
app.use((req, res, next) => {
  req.db = db;
  next();
});

// Health check endpoint (no auth required)
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    env: NODE_ENV
  });
});

// License check middleware (optional)
const licenseGuard = (req, res, next) => {
  const licenseKey = process.env.GHOST_LICENSE_KEY;
  if (!licenseKey) return next();
  
  const providedKey = req.headers['x-license-key'] || req.query.license;
  if (providedKey === licenseKey) return next();
  
  res.status(402).json({ error: 'Valid license key required' });
};

// Public routes (no auth)
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/tenants', tenantRoutes);

// Protected routes
app.use('/api/campaigns', authenticate, campaignRoutes);
app.use('/api/leads', authenticate, leadRoutes);
app.use('/api/sequences', authenticate, sequenceRoutes);
app.use('/api/analytics', authenticate, analyticsRoutes);
app.use('/api/ai', authenticate, aiRoutes);
app.use('/api/config', authenticate, configRoutes);
app.use('/api/email', authenticate, emailRoutes);

// Serve static files from frontend build
app.use(express.static(path.join(__dirname, '../frontend/dist')));

// SPA fallback - must be after API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});

// Error handling (must be last)
app.use(errorHandler);

// Start server
async function startServer() {
  try {
    // Initialize database
    await db.connect();
    await db.initializeSchema();
    logger.info('Database initialized successfully');
    
    // Seed default data if needed
    await seedDefaultData(db);
    
    // Start scheduler
    scheduler.start();
    logger.info('Scheduler started');
    
    app.listen(PORT, () => {
      logger.info(`👻 Ghost Marketing Agent running on port ${PORT}`);
      logger.info(`Environment: ${NODE_ENV}`);
      logger.info(`API available at: http://localhost:${PORT}/api`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

async function seedDefaultData(db) {
  try {
    // Create default tenant if not exists
    const defaultTenant = await db.get('SELECT id FROM tenants WHERE id = ?', ['default']);
    if (!defaultTenant) {
      await db.run(
        'INSERT INTO tenants (id, name, plan, status, created_at) VALUES (?, ?, ?, ?, ?)',
        ['default', 'Default Tenant', 'free', 'active', new Date().toISOString()]
      );
      logger.info('Default tenant created');
    }
    
    // Create admin user if not exists
    const adminUser = await db.get('SELECT id FROM users WHERE email = ?', ['admin@ghost.local']);
    if (!adminUser) {
      const bcrypt = require('bcryptjs');
      const passwordHash = await bcrypt.hash('admin123', 12);
      await db.run(
        'INSERT INTO users (id, tenant_id, email, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ['user_admin', 'default', 'admin@ghost.local', passwordHash, 'admin', 'active', new Date().toISOString()]
      );
      logger.info('Default admin user created (admin@ghost.local / admin123)');
    }
  } catch (error) {
    logger.error('Error seeding default data:', error);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  scheduler.stop();
  await db.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  scheduler.stop();
  await db.close();
  process.exit(0);
});

startServer();

module.exports = app;
