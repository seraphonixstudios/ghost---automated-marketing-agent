import React, { useState } from 'react';
import Button from '../components/Button';
import { useNotification } from '../context/NotificationContext';
import { useTheme } from '../context/ThemeContext';

const Settings = () => {
  const { success } = useNotification();
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('general');
  const [settings, setSettings] = useState({
    companyName: 'My Company', fromEmail: 'noreply@example.com',
    timezone: 'UTC', language: 'en', notifications: true, autoSave: true
  });
  const handleSave = () => success('Settings saved successfully');
  const tabs = [
    { id: 'general', label: 'General' }, { id: 'email', label: 'Email' },
    { id: 'notifications', label: 'Notifications' }, { id: 'integrations', label: 'Integrations' },
    { id: 'api', label: 'API Keys' }
  ];
  return (
    <div className="settings-page">
      <div className="page-header">
        <h1>Settings</h1>
        <Button variant="primary" onClick={handleSave}>Save Changes</Button>
      </div>
      <div className="settings-layout">
        <div className="settings-sidebar">
          {tabs.map(tab => (
            <button key={tab.id} className={activeTab === tab.id ? 'active' : ''}
              onClick={() => setActiveTab(tab.id)}>{tab.label}</button>
          ))}
        </div>
        <div className="settings-content">
          {activeTab === 'general' && (
            <div className="settings-section">
              <h3>General Settings</h3>
              <div className="form-group">
                <label>Company Name</label>
                <input type="text" value={settings.companyName}
                  onChange={(e) => setSettings({...settings, companyName: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Timezone</label>
                <select value={settings.timezone}
                  onChange={(e) => setSettings({...settings, timezone: e.target.value})}>
                  <option value="UTC">UTC</option>
                  <option value="EST">Eastern Time</option>
                  <option value="PST">Pacific Time</option>
                </select>
              </div>
              <div className="form-group">
                <label>Theme</label>
                <button className="theme-toggle-btn" onClick={toggleTheme}>
                  {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                </button>
              </div>
            </div>
          )}
          {activeTab === 'email' && (
            <div className="settings-section">
              <h3>Email Settings</h3>
              <div className="form-group">
                <label>From Email Address</label>
                <input type="email" value={settings.fromEmail}
                  onChange={(e) => setSettings({...settings, fromEmail: e.target.value})} />
              </div>
              <div className="form-group">
                <label>SMTP Host</label>
                <input type="text" placeholder="smtp.example.com" />
              </div>
            </div>
          )}
          {activeTab === 'notifications' && (
            <div className="settings-section">
              <h3>Notification Preferences</h3>
              <div className="form-group checkbox">
                <input type="checkbox" checked={settings.notifications}
                  onChange={(e) => setSettings({...settings, notifications: e.target.checked})} id="notif" />
                <label htmlFor="notif">Enable email notifications</label>
              </div>
            </div>
          )}
          {activeTab === 'integrations' && (
            <div className="settings-section">
              <h3>Connected Integrations</h3>
              <div className="integration-list">
                {['Salesforce', 'HubSpot', 'Zapier', 'Slack'].map(name => (
                  <div key={name} className="integration-item">
                    <span>{name}</span>
                    <Button variant="secondary" size="sm">Connect</Button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {activeTab === 'api' && (
            <div className="settings-section">
              <h3>API Keys</h3>
              <div className="form-group">
                <label>API Key</label>
                <div className="input-group">
                  <input type="text" value="gh_live_xxxxxxxxxxxx" readOnly />
                  <Button variant="secondary" size="sm">Copy</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
