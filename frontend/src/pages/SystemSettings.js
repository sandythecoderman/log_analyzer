import React, { useState, useEffect } from 'react';
import { 
  RiSettingsLine,
  RiSave3Line,
  RiRefreshLine,
  RiDatabase2Line,
  RiShieldCheckLine,
  RiNotificationLine,
  RiServerLine,
  RiGlobalLine,
  RiCheckLine,
  RiCloseLine
} from 'react-icons/ri';

const SystemSettings = ({ user }) => {
  const [settings, setSettings] = useState({
    system: {
      retention_days: 30,
      max_log_size: 1000,
      enable_compression: true,
      auto_archive: true
    },
    security: {
      session_timeout: 30,
      password_expiry: 90,
      max_failed_attempts: 5,
      enable_2fa: false
    },
    notifications: {
      email_enabled: true,
      sms_enabled: false,
      webhook_enabled: true,
      alert_frequency: 'immediate'
    },
    performance: {
      index_refresh_interval: 30,
      query_timeout: 60,
      batch_size: 1000,
      enable_caching: true
    }
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('system');

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      // In a real implementation, fetch settings from API
      // For now, using default settings
      setLoading(false);
    } catch (error) {
      console.error('Error loading settings:', error);
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      // In a real implementation, save settings to API
      await new Promise(resolve => setTimeout(resolve, 1000)); // Simulate API call
      
      setMessage({ type: 'success', text: 'Settings saved successfully' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to save settings' });
      setTimeout(() => setMessage(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = (category, key, value) => {
    setSettings(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [key]: value
      }
    }));
  };

  const tabs = [
    { id: 'system', label: 'System', icon: RiServerLine },
    { id: 'security', label: 'Security', icon: RiShieldCheckLine },
    { id: 'notifications', label: 'Notifications', icon: RiNotificationLine },
    { id: 'performance', label: 'Performance', icon: RiDatabase2Line }
  ];

  return (
    <div className="system-settings">
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <RiSettingsLine className="page-icon" />
          <div>
            <h1>System Settings</h1>
            <p>Configure system behavior and preferences</p>
          </div>
        </div>
        
        <div className="page-actions">
          <button 
            className="btn btn-secondary"
            onClick={loadSettings}
            disabled={loading}
          >
            <RiRefreshLine className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          <button 
            className="btn btn-primary"
            onClick={saveSettings}
            disabled={saving}
          >
            <RiSave3Line />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Message */}
      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.type === 'success' ? <RiCheckLine /> : <RiCloseLine />}
          {message.text}
        </div>
      )}

      {/* Settings Content */}
      <div className="settings-container">
        {/* Settings Tabs */}
        <div className="settings-sidebar">
          <nav className="settings-nav">
            {tabs.map(tab => {
              const IconComponent = tab.icon;
              return (
                <button
                  key={tab.id}
                  className={`settings-nav-item ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <IconComponent className="settings-nav-icon" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Settings Content */}
        <div className="settings-content">
          {/* System Settings */}
          {activeTab === 'system' && (
            <div className="settings-section">
              <div className="settings-section-header">
                <h2>System Configuration</h2>
                <p>General system settings and data management</p>
              </div>

              <div className="settings-grid">
                <div className="setting-item">
                  <label className="setting-label">
                    Data Retention Period
                    <span className="setting-description">How long to keep log data (days)</span>
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.system.retention_days}
                    onChange={(e) => updateSetting('system', 'retention_days', parseInt(e.target.value))}
                    min="1"
                    max="365"
                  />
                </div>

                <div className="setting-item">
                  <label className="setting-label">
                    Maximum Log Size (MB)
                    <span className="setting-description">Maximum size for individual log files</span>
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.system.max_log_size}
                    onChange={(e) => updateSetting('system', 'max_log_size', parseInt(e.target.value))}
                    min="10"
                    max="10000"
                  />
                </div>

                <div className="setting-item">
                  <label className="setting-checkbox">
                    <input
                      type="checkbox"
                      checked={settings.system.enable_compression}
                      onChange={(e) => updateSetting('system', 'enable_compression', e.target.checked)}
                    />
                    <span>Enable Log Compression</span>
                    <span className="setting-description">Compress logs to save storage space</span>
                  </label>
                </div>

                <div className="setting-item">
                  <label className="setting-checkbox">
                    <input
                      type="checkbox"
                      checked={settings.system.auto_archive}
                      onChange={(e) => updateSetting('system', 'auto_archive', e.target.checked)}
                    />
                    <span>Auto Archive Old Logs</span>
                    <span className="setting-description">Automatically archive logs after retention period</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Security Settings */}
          {activeTab === 'security' && (
            <div className="settings-section">
              <div className="settings-section-header">
                <h2>Security Configuration</h2>
                <p>Authentication and access control settings</p>
              </div>

              <div className="settings-grid">
                <div className="setting-item">
                  <label className="setting-label">
                    Session Timeout (minutes)
                    <span className="setting-description">Automatic logout after inactivity</span>
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.security.session_timeout}
                    onChange={(e) => updateSetting('security', 'session_timeout', parseInt(e.target.value))}
                    min="5"
                    max="480"
                  />
                </div>

                <div className="setting-item">
                  <label className="setting-label">
                    Password Expiry (days)
                    <span className="setting-description">Force password change after this period</span>
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.security.password_expiry}
                    onChange={(e) => updateSetting('security', 'password_expiry', parseInt(e.target.value))}
                    min="30"
                    max="365"
                  />
                </div>

                <div className="setting-item">
                  <label className="setting-label">
                    Max Failed Login Attempts
                    <span className="setting-description">Lock account after this many failed attempts</span>
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.security.max_failed_attempts}
                    onChange={(e) => updateSetting('security', 'max_failed_attempts', parseInt(e.target.value))}
                    min="3"
                    max="10"
                  />
                </div>

                <div className="setting-item">
                  <label className="setting-checkbox">
                    <input
                      type="checkbox"
                      checked={settings.security.enable_2fa}
                      onChange={(e) => updateSetting('security', 'enable_2fa', e.target.checked)}
                    />
                    <span>Enable Two-Factor Authentication</span>
                    <span className="setting-description">Require 2FA for all users</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Notification Settings */}
          {activeTab === 'notifications' && (
            <div className="settings-section">
              <div className="settings-section-header">
                <h2>Notification Configuration</h2>
                <p>Configure how and when notifications are sent</p>
              </div>

              <div className="settings-grid">
                <div className="setting-item">
                  <label className="setting-checkbox">
                    <input
                      type="checkbox"
                      checked={settings.notifications.email_enabled}
                      onChange={(e) => updateSetting('notifications', 'email_enabled', e.target.checked)}
                    />
                    <span>Enable Email Notifications</span>
                    <span className="setting-description">Send alerts via email</span>
                  </label>
                </div>

                <div className="setting-item">
                  <label className="setting-checkbox">
                    <input
                      type="checkbox"
                      checked={settings.notifications.sms_enabled}
                      onChange={(e) => updateSetting('notifications', 'sms_enabled', e.target.checked)}
                    />
                    <span>Enable SMS Notifications</span>
                    <span className="setting-description">Send critical alerts via SMS</span>
                  </label>
                </div>

                <div className="setting-item">
                  <label className="setting-checkbox">
                    <input
                      type="checkbox"
                      checked={settings.notifications.webhook_enabled}
                      onChange={(e) => updateSetting('notifications', 'webhook_enabled', e.target.checked)}
                    />
                    <span>Enable Webhook Notifications</span>
                    <span className="setting-description">Send alerts to external webhook URLs</span>
                  </label>
                </div>

                <div className="setting-item">
                  <label className="setting-label">
                    Alert Frequency
                    <span className="setting-description">How often to send alert notifications</span>
                  </label>
                  <select
                    className="form-select"
                    value={settings.notifications.alert_frequency}
                    onChange={(e) => updateSetting('notifications', 'alert_frequency', e.target.value)}
                  >
                    <option value="immediate">Immediate</option>
                    <option value="every_5_minutes">Every 5 minutes</option>
                    <option value="every_15_minutes">Every 15 minutes</option>
                    <option value="hourly">Hourly</option>
                    <option value="daily">Daily</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Performance Settings */}
          {activeTab === 'performance' && (
            <div className="settings-section">
              <div className="settings-section-header">
                <h2>Performance Configuration</h2>
                <p>Optimize system performance and resource usage</p>
              </div>

              <div className="settings-grid">
                <div className="setting-item">
                  <label className="setting-label">
                    Index Refresh Interval (seconds)
                    <span className="setting-description">How often to refresh search indexes</span>
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.performance.index_refresh_interval}
                    onChange={(e) => updateSetting('performance', 'index_refresh_interval', parseInt(e.target.value))}
                    min="5"
                    max="300"
                  />
                </div>

                <div className="setting-item">
                  <label className="setting-label">
                    Query Timeout (seconds)
                    <span className="setting-description">Maximum time to wait for query results</span>
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.performance.query_timeout}
                    onChange={(e) => updateSetting('performance', 'query_timeout', parseInt(e.target.value))}
                    min="10"
                    max="300"
                  />
                </div>

                <div className="setting-item">
                  <label className="setting-label">
                    Batch Processing Size
                    <span className="setting-description">Number of logs to process in each batch</span>
                  </label>
                  <input
                    type="number"
                    className="form-input"
                    value={settings.performance.batch_size}
                    onChange={(e) => updateSetting('performance', 'batch_size', parseInt(e.target.value))}
                    min="100"
                    max="10000"
                  />
                </div>

                <div className="setting-item">
                  <label className="setting-checkbox">
                    <input
                      type="checkbox"
                      checked={settings.performance.enable_caching}
                      onChange={(e) => updateSetting('performance', 'enable_caching', e.target.checked)}
                    />
                    <span>Enable Query Caching</span>
                    <span className="setting-description">Cache frequently used queries for better performance</span>
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SystemSettings;