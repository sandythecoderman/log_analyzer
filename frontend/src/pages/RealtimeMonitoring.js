import React, { useState, useEffect } from 'react';
import { 
  RiEyeLine,
  RiPlayLine,
  RiPauseLine,
  RiStopLine,
  RiRefreshLine,
  RiFilterLine,
  RiDownloadLine,
  RiFullscreenLine,
  RiTimeLine,
  RiAlarmWarningLine,
  RiDatabase2Line
} from 'react-icons/ri';

const RealtimeMonitoring = ({ user }) => {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [logs, setLogs] = useState([]);
  const [filteredLogs, setFilteredLogs] = useState([]);
  const [filters, setFilters] = useState({
    level: '',
    source: '',
    searchTerm: ''
  });
  const [autoScroll, setAutoScroll] = useState(true);
  const [refreshRate, setRefreshRate] = useState(1000); // 1 second
  const [stats, setStats] = useState({
    total: 0,
    errors: 0,
    warnings: 0,
    info: 0
  });

  useEffect(() => {
    let interval;
    if (isMonitoring) {
      interval = setInterval(() => {
        fetchNewLogs();
      }, refreshRate);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isMonitoring, refreshRate]);

  useEffect(() => {
    applyFilters();
  }, [logs, filters]);

  useEffect(() => {
    if (autoScroll && filteredLogs.length > 0) {
      const logsContainer = document.getElementById('logs-container');
      if (logsContainer) {
        logsContainer.scrollTop = logsContainer.scrollHeight;
      }
    }
  }, [filteredLogs, autoScroll]);

  const fetchNewLogs = async () => {
    try {
      // Simulate real-time log generation
      const newLog = generateMockLog();
      setLogs(prevLogs => {
        const updatedLogs = [...prevLogs, newLog];
        // Keep only last 1000 logs for performance
        return updatedLogs.slice(-1000);
      });
      
      // Update stats
      setStats(prevStats => ({
        total: prevStats.total + 1,
        errors: prevStats.errors + (newLog.level === 'ERROR' ? 1 : 0),
        warnings: prevStats.warnings + (newLog.level === 'WARNING' ? 1 : 0),
        info: prevStats.info + (newLog.level === 'INFO' ? 1 : 0)
      }));
    } catch (error) {
      console.error('Error fetching logs:', error);
    }
  };

  const generateMockLog = () => {
    const levels = ['ERROR', 'WARNING', 'INFO', 'DEBUG'];
    const sources = ['web-server', 'database', 'auth-service', 'payment-gateway', 'file-server'];
    const messages = [
      'User authentication successful',
      'Database connection established',
      'Payment processing completed',
      'File upload failed - insufficient permissions',
      'Cache miss for user session',
      'API rate limit exceeded',
      'Backup process started',
      'Security scan completed',
      'Memory usage high - 85%',
      'Network timeout on external API call'
    ];

    return {
      id: Date.now() + Math.random(),
      timestamp: new Date().toISOString(),
      level: levels[Math.floor(Math.random() * levels.length)],
      source: sources[Math.floor(Math.random() * sources.length)],
      message: messages[Math.floor(Math.random() * messages.length)],
      host: `server-${Math.floor(Math.random() * 10) + 1}`,
      service: `service-${Math.floor(Math.random() * 5) + 1}`
    };
  };

  const applyFilters = () => {
    let filtered = logs;
    
    if (filters.level) {
      filtered = filtered.filter(log => log.level === filters.level);
    }
    
    if (filters.source) {
      filtered = filtered.filter(log => log.source === filters.source);
    }
    
    if (filters.searchTerm) {
      const term = filters.searchTerm.toLowerCase();
      filtered = filtered.filter(log => 
        log.message.toLowerCase().includes(term) ||
        log.source.toLowerCase().includes(term) ||
        log.host.toLowerCase().includes(term)
      );
    }
    
    setFilteredLogs(filtered);
  };

  const startMonitoring = () => {
    setIsMonitoring(true);
  };

  const pauseMonitoring = () => {
    setIsMonitoring(false);
  };

  const stopMonitoring = () => {
    setIsMonitoring(false);
    setLogs([]);
    setFilteredLogs([]);
    setStats({
      total: 0,
      errors: 0,
      warnings: 0,
      info: 0
    });
  };

  const exportLogs = () => {
    const csvContent = [
      ['Timestamp', 'Level', 'Source', 'Host', 'Service', 'Message'].join(','),
      ...filteredLogs.map(log => [
        log.timestamp,
        log.level,
        log.source,
        log.host,
        log.service,
        `"${log.message}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `realtime_logs_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const getLogLevelColor = (level) => {
    switch (level) {
      case 'ERROR': return '#ef4444';
      case 'WARNING': return '#f59e0b';
      case 'INFO': return '#10b981';
      case 'DEBUG': return '#6366f1';
      default: return '#64748b';
    }
  };

  const getLogLevelBadgeClass = (level) => {
    switch (level) {
      case 'ERROR': return 'badge-error';
      case 'WARNING': return 'badge-warning';
      case 'INFO': return 'badge-success';
      case 'DEBUG': return 'badge-secondary';
      default: return 'badge-secondary';
    }
  };

  const uniqueSources = [...new Set(logs.map(log => log.source))];

  return (
    <div className="realtime-monitoring">
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <RiEyeLine className="page-icon" />
          <div>
            <h1>Real-time Monitoring</h1>
            <p>Live log stream and system monitoring</p>
          </div>
        </div>
        
        <div className="page-actions">
          <button 
            className="btn btn-secondary"
            onClick={exportLogs}
            disabled={filteredLogs.length === 0}
          >
            <RiDownloadLine />
            Export
          </button>
          <button className="btn btn-secondary">
            <RiFullscreenLine />
            Fullscreen
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="monitoring-controls">
        <div className="control-group">
          <div className="control-buttons">
            {!isMonitoring ? (
              <button 
                className="btn btn-success"
                onClick={startMonitoring}
              >
                <RiPlayLine />
                Start Monitoring
              </button>
            ) : (
              <button 
                className="btn btn-warning"
                onClick={pauseMonitoring}
              >
                <RiPauseLine />
                Pause
              </button>
            )}
            
            <button 
              className="btn btn-error"
              onClick={stopMonitoring}
              disabled={!isMonitoring && logs.length === 0}
            >
              <RiStopLine />
              Stop & Clear
            </button>
          </div>
          
          <div className="monitoring-status">
            <span className={`status-indicator ${isMonitoring ? 'active' : 'inactive'}`}>
              {isMonitoring ? 'LIVE' : 'STOPPED'}
            </span>
            <span className="log-count">{filteredLogs.length} logs</span>
          </div>
        </div>

        <div className="control-settings">
          <div className="setting-group">
            <label>Refresh Rate:</label>
            <select 
              value={refreshRate}
              onChange={(e) => setRefreshRate(parseInt(e.target.value))}
              className="form-select"
            >
              <option value={500}>0.5s</option>
              <option value={1000}>1s</option>
              <option value={2000}>2s</option>
              <option value={5000}>5s</option>
            </select>
          </div>
          
          <div className="setting-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
              />
              <span>Auto Scroll</span>
            </label>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="monitoring-stats">
        <div className="stat-card">
          <div className="stat-icon">
            <RiDatabase2Line />
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">Total Logs</div>
          </div>
        </div>
        
        <div className="stat-card error">
          <div className="stat-icon">
            <RiAlarmWarningLine />
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.errors}</div>
            <div className="stat-label">Errors</div>
          </div>
        </div>
        
        <div className="stat-card warning">
          <div className="stat-icon">
            <RiAlarmWarningLine />
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.warnings}</div>
            <div className="stat-label">Warnings</div>
          </div>
        </div>
        
        <div className="stat-card success">
          <div className="stat-icon">
            <RiDatabase2Line />
          </div>
          <div className="stat-content">
            <div className="stat-value">{stats.info}</div>
            <div className="stat-label">Info</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="monitoring-filters">
        <div className="filter-group">
          <RiFilterLine className="filter-icon" />
          <input
            type="text"
            placeholder="Search logs..."
            value={filters.searchTerm}
            onChange={(e) => setFilters(prev => ({ ...prev, searchTerm: e.target.value }))}
            className="form-input"
          />
        </div>
        
        <div className="filter-group">
          <select
            value={filters.level}
            onChange={(e) => setFilters(prev => ({ ...prev, level: e.target.value }))}
            className="form-select"
          >
            <option value="">All Levels</option>
            <option value="ERROR">ERROR</option>
            <option value="WARNING">WARNING</option>
            <option value="INFO">INFO</option>
            <option value="DEBUG">DEBUG</option>
          </select>
        </div>
        
        <div className="filter-group">
          <select
            value={filters.source}
            onChange={(e) => setFilters(prev => ({ ...prev, source: e.target.value }))}
            className="form-select"
          >
            <option value="">All Sources</option>
            {uniqueSources.map(source => (
              <option key={source} value={source}>{source}</option>
            ))}
          </select>
        </div>
        
        <button 
          className="btn btn-secondary"
          onClick={() => setFilters({ level: '', source: '', searchTerm: '' })}
        >
          Clear Filters
        </button>
      </div>

      {/* Log Stream */}
      <div className="log-stream-container">
        <div className="log-stream-header">
          <h3>Live Log Stream</h3>
          <div className="stream-info">
            {isMonitoring && (
              <div className="stream-indicator">
                <div className="pulse-dot"></div>
                <span>Streaming live...</span>
              </div>
            )}
          </div>
        </div>
        
        <div 
          id="logs-container"
          className="log-stream"
        >
          {filteredLogs.length === 0 ? (
            <div className="log-stream-empty">
              <RiEyeLine className="empty-icon" />
              <p>
                {isMonitoring 
                  ? 'Waiting for logs...' 
                  : 'Start monitoring to see live logs'
                }
              </p>
            </div>
          ) : (
            <div className="log-entries">
              {filteredLogs.map(log => (
                <div key={log.id} className="log-entry">
                  <div className="log-timestamp">
                    <RiTimeLine className="time-icon" />
                    <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                  
                  <div className="log-level">
                    <span 
                      className={`badge ${getLogLevelBadgeClass(log.level)}`}
                      style={{ backgroundColor: getLogLevelColor(log.level) }}
                    >
                      {log.level}
                    </span>
                  </div>
                  
                  <div className="log-source">
                    <code>{log.source}</code>
                  </div>
                  
                  <div className="log-host">
                    <span className="badge badge-secondary">{log.host}</span>
                  </div>
                  
                  <div className="log-message">
                    {log.message}
                  </div>
                  
                  <div className="log-service">
                    <span className="text-muted">{log.service}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RealtimeMonitoring;