import React, { useState, useEffect } from 'react';
import { logAnalyzerAPI } from '../services/api';
import { formatDistanceToNow } from 'date-fns';
import { useNotifications } from '../components/NotificationSystem';

function AlertsManagement({ user }) {
  const [alerts, setAlerts] = useState([]);
  const [alertRules, setAlertRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreateRule, setShowCreateRule] = useState(false);
  const [activeTab, setActiveTab] = useState('rules');
  const { addNotification } = useNotifications();

  useEffect(() => {
    loadAlertRules();
    loadAlerts();
  }, []);

  const loadAlertRules = async () => {
    try {
      const response = await logAnalyzerAPI.get('/api/v1/alerts/rules');
      setAlertRules(response.data || []);
    } catch (err) {
      console.error('Error loading alert rules:', err);
      setError('Failed to load alert rules');
    }
  };

  const loadAlerts = async () => {
    try {
      setLoading(true);
      const response = await logAnalyzerAPI.get('/api/v1/alerts');
      setAlerts(response.data.alerts || []);
    } catch (err) {
      console.error('Error loading alerts:', err);
      setError('Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  const createAlertRule = async (formData) => {
    try {
      const ruleData = {
        name: formData.get('name'),
        description: formData.get('description'),
        query: formData.get('query'),
        condition: formData.get('condition'),
        threshold: parseFloat(formData.get('threshold')),
        time_window: parseInt(formData.get('time_window')),
        severity: formData.get('severity'),
        email_recipients: formData.get('email_recipients').split(',').map(email => email.trim()).filter(Boolean)
      };

      await logAnalyzerAPI.post('/api/v1/alerts/rules', ruleData);
      
      addNotification({
        type: 'success',
        title: 'Alert Rule Created',
        message: `Alert rule "${ruleData.name}" has been created successfully.`
      });

      setShowCreateRule(false);
      loadAlertRules();
    } catch (err) {
      console.error('Error creating alert rule:', err);
      addNotification({
        type: 'error',
        title: 'Failed to Create Alert Rule',
        message: err.response?.data?.detail || 'An error occurred while creating the alert rule.'
      });
    }
  };

  const acknowledgeAlert = async (alertId) => {
    try {
      await logAnalyzerAPI.put(`/api/v1/alerts/${alertId}/acknowledge`);
      
      addNotification({
        type: 'success',
        title: 'Alert Acknowledged',
        message: 'Alert has been acknowledged successfully.'
      });

      loadAlerts();
    } catch (err) {
      console.error('Error acknowledging alert:', err);
      addNotification({
        type: 'error',
        title: 'Failed to Acknowledge Alert',
        message: 'An error occurred while acknowledging the alert.'
      });
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return '#c0392b';
      case 'high': return '#e74c3c';
      case 'medium': return '#f39c12';
      case 'low': return '#3498db';
      default: return '#95a5a6';
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'critical': return '🚨';
      case 'high': return '⚠️';
      case 'medium': return '📢';
      case 'low': return 'ℹ️';
      default: return '📋';
    }
  };

  if (loading && alerts.length === 0) {
    return (
      <div className="card">
        <div className="loading">
          <p>Loading alerts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="alerts-management">
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2>🚨 Alerts Management</h2>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {(user?.role === 'Administrator' || user?.role === 'Analyst') && (
              <button
                className="btn btn-primary"
                onClick={() => setShowCreateRule(true)}
              >
                ➕ Create Alert Rule
              </button>
            )}
            <button
              className="btn btn-secondary"
              onClick={() => {
                loadAlertRules();
                loadAlerts();
              }}
            >
              🔄 Refresh
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div style={{ 
          display: 'flex', 
          borderBottom: '1px solid #ddd', 
          marginBottom: '1.5rem' 
        }}>
          <button
            className={`btn ${activeTab === 'rules' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ 
              borderRadius: '4px 4px 0 0',
              borderBottom: activeTab === 'rules' ? '2px solid #667eea' : 'none'
            }}
            onClick={() => setActiveTab('rules')}
          >
            📋 Alert Rules ({alertRules.length})
          </button>
          <button
            className={`btn ${activeTab === 'alerts' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ 
              borderRadius: '4px 4px 0 0',
              borderBottom: activeTab === 'alerts' ? '2px solid #667eea' : 'none'
            }}
            onClick={() => setActiveTab('alerts')}
          >
            🚨 Active Alerts ({alerts.filter(a => !a.acknowledged).length})
          </button>
        </div>

        {error && (
          <div className="error" style={{ marginBottom: '1rem' }}>
            {error}
          </div>
        )}

        {/* Alert Rules Tab */}
        {activeTab === 'rules' && (
          <div>
            {alertRules.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
                <p>No alert rules configured.</p>
                {(user?.role === 'Administrator' || user?.role === 'Analyst') && (
                  <button
                    className="btn btn-primary"
                    onClick={() => setShowCreateRule(true)}
                  >
                    Create First Alert Rule
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1rem' }}>
                {alertRules.map((rule, index) => (
                  <div key={rule.id || index} style={{
                    border: '1px solid #ddd',
                    borderRadius: '6px',
                    padding: '1rem',
                    backgroundColor: rule.enabled ? '#fff' : '#f8f9fa'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <span style={{ fontSize: '1.2rem', marginRight: '0.5rem' }}>
                            {getSeverityIcon(rule.severity)}
                          </span>
                          <h4 style={{ margin: 0, color: rule.enabled ? '#333' : '#666' }}>
                            {rule.name}
                          </h4>
                          <span style={{
                            marginLeft: '1rem',
                            padding: '0.2rem 0.5rem',
                            backgroundColor: getSeverityColor(rule.severity),
                            color: 'white',
                            fontSize: '0.7rem',
                            borderRadius: '3px',
                            textTransform: 'uppercase'
                          }}>
                            {rule.severity}
                          </span>
                          {!rule.enabled && (
                            <span style={{
                              marginLeft: '0.5rem',
                              padding: '0.2rem 0.5rem',
                              backgroundColor: '#95a5a6',
                              color: 'white',
                              fontSize: '0.7rem',
                              borderRadius: '3px'
                            }}>
                              DISABLED
                            </span>
                          )}
                        </div>
                        <p style={{ color: '#666', margin: '0 0 0.5rem 0' }}>{rule.description}</p>
                        <div style={{ fontSize: '0.9rem', color: '#888' }}>
                          <div><strong>Condition:</strong> {rule.condition} threshold: {rule.threshold}</div>
                          <div><strong>Time Window:</strong> {rule.time_window} minutes</div>
                          <div><strong>Query:</strong> <code style={{ backgroundColor: '#f8f9fa', padding: '0.2rem 0.4rem', borderRadius: '3px' }}>{rule.query || 'All logs'}</code></div>
                          {rule.email_recipients && rule.email_recipients.length > 0 && (
                            <div><strong>Recipients:</strong> {rule.email_recipients.join(', ')}</div>
                          )}
                          {rule.last_triggered && (
                            <div><strong>Last Triggered:</strong> {formatDistanceToNow(new Date(rule.last_triggered), { addSuffix: true })}</div>
                          )}
                          <div><strong>Trigger Count:</strong> {rule.trigger_count || 0}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Active Alerts Tab */}
        {activeTab === 'alerts' && (
          <div>
            {alerts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
                <p>No alerts found.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1rem' }}>
                {alerts.map((alert, index) => (
                  <div key={alert.id || index} style={{
                    border: `1px solid ${getSeverityColor(alert.severity)}`,
                    borderLeft: `4px solid ${getSeverityColor(alert.severity)}`,
                    borderRadius: '6px',
                    padding: '1rem',
                    backgroundColor: alert.acknowledged ? '#f8f9fa' : '#fff',
                    opacity: alert.acknowledged ? 0.7 : 1
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <span style={{ fontSize: '1.2rem', marginRight: '0.5rem' }}>
                            {getSeverityIcon(alert.severity)}
                          </span>
                          <h4 style={{ margin: 0 }}>{alert.rule_name}</h4>
                          <span style={{
                            marginLeft: '1rem',
                            padding: '0.2rem 0.5rem',
                            backgroundColor: getSeverityColor(alert.severity),
                            color: 'white',
                            fontSize: '0.7rem',
                            borderRadius: '3px',
                            textTransform: 'uppercase'
                          }}>
                            {alert.severity}
                          </span>
                          {alert.acknowledged && (
                            <span style={{
                              marginLeft: '0.5rem',
                              padding: '0.2rem 0.5rem',
                              backgroundColor: '#27ae60',
                              color: 'white',
                              fontSize: '0.7rem',
                              borderRadius: '3px'
                            }}>
                              ACKNOWLEDGED
                            </span>
                          )}
                        </div>
                        <p style={{ margin: '0 0 0.5rem 0' }}>{alert.message}</p>
                        <div style={{ fontSize: '0.9rem', color: '#888' }}>
                          <div><strong>Value:</strong> {alert.value} (threshold: {alert.threshold})</div>
                          <div><strong>Triggered:</strong> {formatDistanceToNow(new Date(alert.timestamp), { addSuffix: true })}</div>
                          {alert.acknowledged_by && (
                            <div><strong>Acknowledged by:</strong> {alert.acknowledged_by} at {new Date(alert.acknowledged_at).toLocaleString()}</div>
                          )}
                        </div>
                      </div>
                      {!alert.acknowledged && (
                        <button
                          className="btn btn-secondary"
                          onClick={() => acknowledgeAlert(alert.id)}
                          style={{ marginLeft: '1rem' }}
                        >
                          ✅ Acknowledge
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Alert Rule Modal */}
      {showCreateRule && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            padding: '2rem',
            borderRadius: '8px',
            width: '600px',
            maxHeight: '80vh',
            overflowY: 'auto'
          }}>
            <h3>➕ Create Alert Rule</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              createAlertRule(new FormData(e.target));
            }}>
              <div className="search-form">
                <div className="form-group">
                  <label>Rule Name *</label>
                  <input
                    type="text"
                    name="name"
                    className="form-control"
                    placeholder="e.g., High Error Rate"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    name="description"
                    className="form-control"
                    rows="2"
                    placeholder="Describe what this alert monitors..."
                  />
                </div>
                <div className="form-group">
                  <label>Query (JSON or text)</label>
                  <textarea
                    name="query"
                    className="form-control"
                    rows="3"
                    placeholder='{"term": {"level": "ERROR"}} or leave empty for all logs'
                  />
                </div>
                <div className="form-group">
                  <label>Condition</label>
                  <select name="condition" className="form-control" required>
                    <option value="count">Count</option>
                    <option value="rate">Rate (per minute)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Threshold *</label>
                  <input
                    type="number"
                    name="threshold"
                    className="form-control"
                    placeholder="e.g., 10"
                    min="0"
                    step="0.1"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Time Window (minutes) *</label>
                  <input
                    type="number"
                    name="time_window"
                    className="form-control"
                    placeholder="e.g., 5"
                    min="1"
                    max="1440"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Severity</label>
                  <select name="severity" className="form-control" required>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Email Recipients (comma-separated)</label>
                  <input
                    type="text"
                    name="email_recipients"
                    className="form-control"
                    placeholder="admin@example.com, ops@example.com"
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateRule(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AlertsManagement;