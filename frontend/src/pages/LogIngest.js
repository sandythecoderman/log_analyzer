import React, { useState } from 'react';
import { logAnalyzerAPI } from '../services/api';

function LogIngest() {
  const [logEntry, setLogEntry] = useState({
    message: '',
    level: 'INFO',
    source: 'application',
    host: '',
    service: '',
    details: ''
  });
  
  const [batchLogs, setBatchLogs] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('single');

  const handleInputChange = (field, value) => {
    setLogEntry(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSingleLogSubmit = async (e) => {
    e.preventDefault();
    
    if (!logEntry.message.trim()) {
      setError('Log message is required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMessage('');

      const payload = {
        ...logEntry,
        timestamp: new Date().toISOString(),
        details: logEntry.details ? JSON.parse(logEntry.details) : {}
      };

      await logAnalyzerAPI.ingestLog(payload);
      
      setSuccessMessage('Log entry ingested successfully!');
      
      // Reset form
      setLogEntry({
        message: '',
        level: 'INFO',
        source: 'application',
        host: '',
        service: '',
        details: ''
      });
      
    } catch (err) {
      console.error('Error ingesting log:', err);
      if (err.response?.data?.detail) {
        setError(`Error: ${err.response.data.detail}`);
      } else {
        setError('Failed to ingest log entry. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBatchLogSubmit = async (e) => {
    e.preventDefault();
    
    if (!batchLogs.trim()) {
      setError('Batch logs data is required');
      return;
    }

    try {
      setLoading(true);
      setError('');
      setSuccessMessage('');

      // Parse batch logs (expecting JSON array or newline-separated JSON objects)
      let logEntries;
      
      if (batchLogs.trim().startsWith('[')) {
        // JSON array format
        logEntries = JSON.parse(batchLogs);
      } else {
        // Newline-separated JSON objects
        logEntries = batchLogs.trim().split('\n')
          .filter(line => line.trim())
          .map(line => JSON.parse(line.trim()));
      }

      // Validate and normalize log entries
      const normalizedEntries = logEntries.map(entry => ({
        message: entry.message || '',
        level: entry.level || 'INFO',
        source: entry.source || 'application',
        host: entry.host || '',
        service: entry.service || '',
        timestamp: entry.timestamp || new Date().toISOString(),
        details: entry.details || {}
      }));

      await logAnalyzerAPI.ingestLogsBatch(normalizedEntries);
      
      setSuccessMessage(`Successfully ingested ${normalizedEntries.length} log entries!`);
      setBatchLogs('');
      
    } catch (err) {
      console.error('Error ingesting batch logs:', err);
      if (err.response?.data?.detail) {
        setError(`Error: ${err.response.data.detail}`);
      } else if (err instanceof SyntaxError) {
        setError('Invalid JSON format. Please check your input.');
      } else {
        setError('Failed to ingest batch logs. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const generateSampleLogs = () => {
    const samples = [
      {
        message: "User authentication successful",
        level: "INFO",
        source: "auth-service",
        host: "web-01",
        service: "authentication",
        details: { user_id: "12345", ip: "192.168.1.100" }
      },
      {
        message: "Database connection failed",
        level: "ERROR",
        source: "database",
        host: "db-01",
        service: "postgres",
        details: { error_code: "CONNECTION_TIMEOUT", retry_count: 3 }
      },
      {
        message: "High CPU usage detected",
        level: "WARNING",
        source: "monitoring",
        host: "app-02",
        service: "system-monitor",
        details: { cpu_percentage: 85, threshold: 80 }
      }
    ];
    
    setBatchLogs(JSON.stringify(samples, null, 2));
  };

  return (
    <div className="log-ingest">
      <div className="card">
        <h2>Log Ingestion</h2>
        <p style={{ color: '#666', marginBottom: '1.5rem' }}>
          Submit log entries to the analyzer for processing and storage.
        </p>

        {/* Tab Navigation */}
        <div style={{ 
          display: 'flex', 
          borderBottom: '1px solid #ddd', 
          marginBottom: '1.5rem' 
        }}>
          <button
            className={`btn ${activeTab === 'single' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ 
              borderRadius: '4px 4px 0 0',
              borderBottom: activeTab === 'single' ? '2px solid #667eea' : 'none'
            }}
            onClick={() => setActiveTab('single')}
          >
            Single Log Entry
          </button>
          <button
            className={`btn ${activeTab === 'batch' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ 
              borderRadius: '4px 4px 0 0',
              borderBottom: activeTab === 'batch' ? '2px solid #667eea' : 'none'
            }}
            onClick={() => setActiveTab('batch')}
          >
            Batch Import
          </button>
        </div>

        {/* Messages */}
        {successMessage && (
          <div style={{ 
            background: '#d4edda', 
            color: '#155724', 
            padding: '1rem', 
            borderRadius: '6px', 
            marginBottom: '1rem',
            border: '1px solid #c3e6cb'
          }}>
            {successMessage}
          </div>
        )}

        {error && (
          <div className="error">
            {error}
          </div>
        )}

        {/* Single Log Entry Tab */}
        {activeTab === 'single' && (
          <form onSubmit={handleSingleLogSubmit}>
            <div className="search-form">
              <div className="form-group">
                <label>Log Message *</label>
                <textarea
                  className="form-control"
                  rows="3"
                  placeholder="Enter log message..."
                  value={logEntry.message}
                  onChange={(e) => handleInputChange('message', e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Log Level</label>
                <select
                  className="form-control"
                  value={logEntry.level}
                  onChange={(e) => handleInputChange('level', e.target.value)}
                >
                  <option value="DEBUG">DEBUG</option>
                  <option value="INFO">INFO</option>
                  <option value="WARNING">WARNING</option>
                  <option value="ERROR">ERROR</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>

              <div className="form-group">
                <label>Source</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., application, auth-service, database"
                  value={logEntry.source}
                  onChange={(e) => handleInputChange('source', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Host</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., web-01, api-server"
                  value={logEntry.host}
                  onChange={(e) => handleInputChange('host', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Service</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g., authentication, payment-processor"
                  value={logEntry.service}
                  onChange={(e) => handleInputChange('service', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Additional Details (JSON)</label>
                <textarea
                  className="form-control"
                  rows="3"
                  placeholder='{"key": "value", "user_id": 12345}'
                  value={logEntry.details}
                  onChange={(e) => handleInputChange('details', e.target.value)}
                />
                <small style={{ color: '#666', fontSize: '0.8rem' }}>
                  Optional: Additional data as JSON object
                </small>
              </div>
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              disabled={loading}
              style={{ marginTop: '1rem' }}
            >
              {loading ? 'Ingesting...' : 'Submit Log Entry'}
            </button>
          </form>
        )}

        {/* Batch Import Tab */}
        {activeTab === 'batch' && (
          <form onSubmit={handleBatchLogSubmit}>
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label>Batch Log Data</label>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={generateSampleLogs}
                  style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem' }}
                >
                  Load Sample Data
                </button>
              </div>
              <textarea
                className="form-control"
                rows="15"
                placeholder={`JSON Array format:
[
  {
    "message": "User login successful",
    "level": "INFO",
    "source": "auth-service",
    "host": "web-01",
    "details": {"user_id": "12345"}
  },
  {
    "message": "Database error occurred",
    "level": "ERROR",
    "source": "database"
  }
]

Or newline-separated JSON objects:
{"message": "Log entry 1", "level": "INFO"}
{"message": "Log entry 2", "level": "ERROR"}`}
                value={batchLogs}
                onChange={(e) => setBatchLogs(e.target.value)}
                style={{ fontFamily: 'monospace', fontSize: '0.9rem' }}
              />
              <small style={{ color: '#666', fontSize: '0.8rem' }}>
                Enter log entries as JSON array or newline-separated JSON objects
              </small>
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              disabled={loading}
              style={{ marginTop: '1rem' }}
            >
              {loading ? 'Processing...' : 'Import Batch Logs'}
            </button>
          </form>
        )}
      </div>

      {/* API Information */}
      <div className="card">
        <h3>API Integration</h3>
        <p style={{ marginBottom: '1rem' }}>
          You can also send logs programmatically using the REST API:
        </p>
        
        <div style={{ 
          background: '#f8f9fa', 
          padding: '1rem', 
          borderRadius: '6px',
          fontFamily: 'monospace',
          fontSize: '0.9rem',
          marginBottom: '1rem'
        }}>
          <div><strong>Single log entry:</strong></div>
          <div>POST /api/v1/logs</div>
          <br />
          <div><strong>Batch logs:</strong></div>
          <div>POST /api/v1/logs/batch</div>
        </div>

        <div style={{ 
          background: '#f8f9fa', 
          padding: '1rem', 
          borderRadius: '6px',
          fontFamily: 'monospace',
          fontSize: '0.9rem'
        }}>
          <div><strong>Example payload:</strong></div>
          <pre style={{ margin: '0.5rem 0', whiteSpace: 'pre-wrap' }}>
{JSON.stringify({
  message: "Application started successfully",
  level: "INFO",
  source: "application",
  host: "server-01",
  service: "web-app",
  details: {
    version: "1.0.0",
    port: 8080
  }
}, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}

export default LogIngest;