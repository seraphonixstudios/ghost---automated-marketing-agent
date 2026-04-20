/**
 * Database Model - Better-SQLite3 based
 * Multi-tenant database with full CRUD support
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class DatabaseManager {
  constructor() {
    this.db = null;
    this.dbPath = process.env.DB_PATH || path.join(__dirname, '../data/ghost.db');
  }

  connect() {
    // Ensure data directory exists
    const dataDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL'); // Better concurrency
    this.db.pragma('foreign_keys = ON');
    
    return this;
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  initializeSchema() {
    // Tenants table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tenants (
        id TEXT PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        plan TEXT DEFAULT 'free',
        status TEXT DEFAULT 'active',
        settings TEXT DEFAULT '{}',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Users table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        first_name TEXT,
        last_name TEXT,
        role TEXT DEFAULT 'user',
        status TEXT DEFAULT 'active',
        last_login TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        UNIQUE(tenant_id, email)
      )
    `);

    // Campaigns table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        type TEXT DEFAULT 'email',
        status TEXT DEFAULT 'draft',
        goal TEXT,
        target_audience TEXT,
        budget REAL,
        start_date TEXT,
        end_date TEXT,
        settings TEXT DEFAULT '{}',
        metrics TEXT DEFAULT '{}',
        created_by TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      )
    `);

    // Sequences table (email sequences/workflows)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sequences (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        campaign_id TEXT,
        name TEXT NOT NULL,
        description TEXT,
        trigger_type TEXT DEFAULT 'manual',
        trigger_conditions TEXT DEFAULT '{}',
        status TEXT DEFAULT 'draft',
        settings TEXT DEFAULT '{}',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL
      )
    `);

    // Sequence steps
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sequence_steps (
        id TEXT PRIMARY KEY,
        sequence_id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        step_order INTEGER DEFAULT 0,
        type TEXT DEFAULT 'email',
        name TEXT,
        subject TEXT,
        content TEXT,
        delay_hours INTEGER DEFAULT 0,
        conditions TEXT DEFAULT '{}',
        status TEXT DEFAULT 'active',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sequence_id) REFERENCES sequences(id) ON DELETE CASCADE,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      )
    `);

    // Leads table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        email TEXT NOT NULL,
        first_name TEXT,
        last_name TEXT,
        company TEXT,
        phone TEXT,
        title TEXT,
        source TEXT,
        status TEXT DEFAULT 'new',
        score INTEGER DEFAULT 0,
        tags TEXT DEFAULT '[]',
        custom_fields TEXT DEFAULT '{}',
        last_activity TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        UNIQUE(tenant_id, email)
      )
    `);

    // Lead activities
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS lead_activities (
        id TEXT PRIMARY KEY,
        lead_id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        type TEXT NOT NULL,
        description TEXT,
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      )
    `);

    // Tags table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tags (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT DEFAULT '#3b82f6',
        description TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        UNIQUE(tenant_id, name)
      )
    `);

    // Lead-Tag junction
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS lead_tags (
        lead_id TEXT NOT NULL,
        tag_id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (lead_id, tag_id),
        FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      )
    `);

    // Email logs
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS email_logs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        lead_id TEXT,
        sequence_step_id TEXT,
        campaign_id TEXT,
        to_email TEXT NOT NULL,
        subject TEXT,
        status TEXT DEFAULT 'pending',
        provider TEXT,
        provider_message_id TEXT,
        sent_at TEXT,
        opened_at TEXT,
        clicked_at TEXT,
        bounce_reason TEXT,
        error_message TEXT,
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
        FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL
      )
    `);

    // Analytics events
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS analytics_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        event_name TEXT,
        entity_type TEXT,
        entity_id TEXT,
        metadata TEXT DEFAULT '{}',
        session_id TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      )
    `);

    // Tenant configuration
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tenant_configs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tenant_id TEXT NOT NULL UNIQUE,
        email_provider TEXT DEFAULT 'smtp',
        email_config TEXT DEFAULT '{}',
        social_config TEXT DEFAULT '{}',
        ai_config TEXT DEFAULT '{}',
        webhook_url TEXT,
        notification_settings TEXT DEFAULT '{}',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      )
    `);

    // Templates
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS templates (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT DEFAULT 'email',
        category TEXT,
        subject TEXT,
        content TEXT,
        variables TEXT DEFAULT '[]',
        is_public INTEGER DEFAULT 0,
        created_by TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
      )
    `);

    // Create indexes for performance
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_leads_tenant ON leads(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(tenant_id, email);
      CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(tenant_id, status);
      CREATE INDEX IF NOT EXISTS idx_leads_score ON leads(tenant_id, score);
      CREATE INDEX IF NOT EXISTS idx_campaigns_tenant ON campaigns(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_sequences_tenant ON sequences(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_email_logs_tenant ON email_logs(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_email_logs_lead ON email_logs(lead_id);
      CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs(tenant_id, status);
      CREATE INDEX IF NOT EXISTS idx_analytics_tenant ON analytics_events(tenant_id);
      CREATE INDEX IF NOT EXISTS idx_analytics_type ON analytics_events(tenant_id, event_type);
      CREATE INDEX IF NOT EXISTS idx_activities_lead ON lead_activities(lead_id);
    `);

    return this;
  }

  // Generic query methods
  get(sql, params = []) {
    return this.db.prepare(sql).get(params);
  }

  all(sql, params = []) {
    return this.db.prepare(sql).all(params);
  }

  run(sql, params = []) {
    return this.db.prepare(sql).run(params);
  }

  exec(sql) {
    return this.db.exec(sql);
  }

  // Transaction support
  transaction(fn) {
    const transaction = this.db.transaction(fn);
    return transaction();
  }

  // Helper: Get all for tenant
  getAllForTenant(table, tenantId, options = {}) {
    const { where = '', params = [], orderBy = 'created_at DESC', limit, offset } = options;
    let sql = `SELECT * FROM ${table} WHERE tenant_id = ?`;
    const queryParams = [tenantId];

    if (where) {
      sql += ` AND ${where}`;
      queryParams.push(...params);
    }

    if (orderBy) {
      sql += ` ORDER BY ${orderBy}`;
    }

    if (limit) {
      sql += ` LIMIT ?`;
      queryParams.push(limit);
    }

    if (offset) {
      sql += ` OFFSET ?`;
      queryParams.push(offset);
    }

    return this.all(sql, queryParams);
  }

  // Helper: Count for tenant
  countForTenant(table, tenantId, where = '', params = []) {
    let sql = `SELECT COUNT(*) as count FROM ${table} WHERE tenant_id = ?`;
    const queryParams = [tenantId];

    if (where) {
      sql += ` AND ${where}`;
      queryParams.push(...params);
    }

    const result = this.get(sql, queryParams);
    return result ? result.count : 0;
  }

  // Helper: Insert with ID generation
  insert(table, data) {
    const { v4: uuidv4 } = require('uuid');
    const id = data.id || uuidv4();
    const now = new Date().toISOString();

    const record = {
      id,
      ...data,
      created_at: data.created_at || now,
      updated_at: now
    };

    const columns = Object.keys(record);
    const placeholders = columns.map(() => '?').join(', ');
    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;

    this.run(sql, Object.values(record));
    return id;
  }

  // Helper: Update
  update(table, id, data, tenantId = null) {
    const now = new Date().toISOString();
    const updates = { ...data, updated_at: now };

    const columns = Object.keys(updates).map(key => `${key} = ?`).join(', ');
    let sql = `UPDATE ${table} SET ${columns} WHERE id = ?`;
    const params = [...Object.values(updates), id];

    if (tenantId) {
      sql += ' AND tenant_id = ?';
      params.push(tenantId);
    }

    const result = this.run(sql, params);
    return result.changes > 0;
  }

  // Helper: Delete
  delete(table, id, tenantId = null) {
    let sql = `DELETE FROM ${table} WHERE id = ?`;
    const params = [id];

    if (tenantId) {
      sql += ' AND tenant_id = ?';
      params.push(tenantId);
    }

    const result = this.run(sql, params);
    return result.changes > 0;
  }
}

module.exports = DatabaseManager;
