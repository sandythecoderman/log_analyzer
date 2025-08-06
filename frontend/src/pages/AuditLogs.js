import React, { useState, useEffect } from 'react';
import { 
  RiAuditLine,
  RiSearchLine,
  RiFilterLine,
  RiDownloadLine,
  RiEyeLine,
  RiUserLine,
  RiShieldLine,
  RiCalendarLine,
  RiCheckLine,
  RiCloseLine
} from 'react-icons/ri';

const AuditLogs = ({ user }) => {
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAction, setSelectedAction] = useState('');
  const [selectedUser, setSelectedUser] = useState('');
  const [dateRange, setDateRange] = useState('24h');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const actionTypes = [
    'USER_LOGIN',
    'USER_LOGOUT', 
    'USER_CREATE',
    'USER_UPDATE',
    'USER_DELETE',
    'LOG_SEARCH',
    'LOG_INGEST',
    'ALERT_CREATE',
    'ALERT_UPDATE',
    'SYSTEM_CONFIG'
  ];

  useEffect(() => {
    loadAuditLogs();
  }, [searchTerm, selectedAction, selectedUser, dateRange, currentPage]);

  const loadAuditLogs = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/v1/audit/logs', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch audit logs');
      }
      
      const data = await response.json();
      setAuditLogs(data.logs || []);
      setTotalPages(Math.ceil((data.total || 0) / 50)); // Assuming 50 per page
    } catch (error) {
      console.error('Error loading audit logs:', error);
      // Mock data for demo
      setAuditLogs(generateMockAuditLogs());
    } finally {
      setLoading(false);
    }
  };

  const generateMockAuditLogs = () => {
    const actions = [
      { action: 'USER_LOGIN', user: 'admin', resource: 'auth', details: { ip: '192.168.1.100' }, success: true },
      { action: 'LOG_SEARCH', user: 'analyst', resource: 'logs', details: { query: 'error level' }, success: true },
      { action: 'USER_CREATE', user: 'admin', resource: 'user:new_user', details: { role: 'Viewer' }, success: true },
      { action: 'ALERT_CREATE', user: 'analyst', resource: 'alert:high_cpu', details: { threshold: '80%' }, success: true },
      { action: 'USER_LOGIN', user: 'unknown', resource: 'auth', details: { ip: '10.0.0.50' }, success: false },
      { action: 'SYSTEM_CONFIG', user: 'admin', resource: 'settings', details: { section: 'security' }, success: true },
      { action: 'LOG_INGEST', user: 'system', resource: 'logs', details: { source: 'web-server' }, success: true },
      { action: 'USER_UPDATE', user: 'admin', resource: 'user:analyst', details: { field: 'role' }, success: true }
    ];

    return actions.map((action, index) => ({
      id: index + 1,
      timestamp: new Date(Date.now() - Math.random() * 86400000).toISOString(),
      user_id: `user_${action.user}`,
      username: action.user,
      action: action.action,
      resource: action.resource,
      details: action.details,
      ip_address: action.details.ip || '192.168.1.100',
      user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      success: action.success,
      error_message: action.success ? null : 'Authentication failed'
    }));
  };

  const getActionIcon = (action) => {
    switch (action) {
      case 'USER_LOGIN':
      case 'USER_LOGOUT':
        return <RiUserLine className="text-blue-500" />;
      case 'USER_CREATE':
      case 'USER_UPDATE':
      case 'USER_DELETE':
        return <RiShieldLine className="text-purple-500" />;
      case 'LOG_SEARCH':
      case 'LOG_INGEST':
        return <RiSearchLine className="text-green-500" />;
      default:
        return <RiAuditLine className="text-gray-500" />;
    }
  };

  const getActionBadgeClass = (action) => {
    if (action.includes('DELETE')) return 'badge-error';
    if (action.includes('CREATE')) return 'badge-success';
    if (action.includes('UPDATE')) return 'badge-warning';
    if (action.includes('LOGIN')) return 'badge-primary';
    return 'badge-secondary';
  };

  const filteredLogs = auditLogs.filter(log => {
    const matchesSearch = !searchTerm || 
      log.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.resource.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = !selectedAction || log.action === selectedAction;
    const matchesUser = !selectedUser || log.username === selectedUser;
    
    return matchesSearch && matchesAction && matchesUser;
  });

  const exportAuditLogs = () => {
    const csvContent = [
      ['Timestamp', 'User', 'Action', 'Resource', 'Success', 'IP Address', 'Details'].join(','),
      ...filteredLogs.map(log => [
        log.timestamp,
        log.username,
        log.action,
        log.resource,
        log.success,
        log.ip_address,
        JSON.stringify(log.details || {})
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const uniqueUsers = [...new Set(auditLogs.map(log => log.username))];

  return (
    <div className="audit-logs">
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <RiAuditLine className="page-icon" />
          <div>
            <h1>Audit Logs</h1>
            <p>Track user activities and system events</p>
          </div>
        </div>
        
        <div className="page-actions">
          <button 
            className="btn btn-secondary"
            onClick={exportAuditLogs}
          >
            <RiDownloadLine />
            Export Logs
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <RiSearchLine className="search-icon" />
          <input
            type="text"
            placeholder="Search audit logs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="form-input"
          />
        </div>
        
        <div className="filter-group">
          <RiFilterLine className="filter-icon" />
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="form-select"
          >
            <option value="">All Actions</option>
            {actionTypes.map(action => (
              <option key={action} value={action}>{action}</option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <RiUserLine className="filter-icon" />
          <select
            value={selectedUser}
            onChange={(e) => setSelectedUser(e.target.value)}
            className="form-select"
          >
            <option value="">All Users</option>
            {uniqueUsers.map(username => (
              <option key={username} value={username}>{username}</option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <RiCalendarLine className="filter-icon" />
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="form-select"
          >
            <option value="1h">Last Hour</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="audit-summary">
        <div className="summary-card">
          <div className="summary-icon success">
            <RiCheckLine />
          </div>
          <div className="summary-content">
            <div className="summary-value">
              {filteredLogs.filter(log => log.success).length}
            </div>
            <div className="summary-label">Successful Actions</div>
          </div>
        </div>
        
        <div className="summary-card">
          <div className="summary-icon error">
            <RiCloseLine />
          </div>
          <div className="summary-content">
            <div className="summary-value">
              {filteredLogs.filter(log => !log.success).length}
            </div>
            <div className="summary-label">Failed Actions</div>
          </div>
        </div>
        
        <div className="summary-card">
          <div className="summary-icon primary">
            <RiUserLine />
          </div>
          <div className="summary-content">
            <div className="summary-value">{uniqueUsers.length}</div>
            <div className="summary-label">Active Users</div>
          </div>
        </div>
        
        <div className="summary-card">
          <div className="summary-icon secondary">
            <RiAuditLine />
          </div>
          <div className="summary-content">
            <div className="summary-value">{filteredLogs.length}</div>
            <div className="summary-label">Total Events</div>
          </div>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="card">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Action</th>
                <th>Resource</th>
                <th>Status</th>
                <th>IP Address</th>
                <th>Details</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center">
                    <div className="loading-spinner"></div>
                    <span className="ml-2">Loading audit logs...</span>
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center text-muted">
                    No audit logs found
                  </td>
                </tr>
              ) : (
                filteredLogs.map(log => (
                  <tr key={log.id}>
                    <td>
                      <div className="timestamp-cell">
                        <div className="timestamp-date">
                          {new Date(log.timestamp).toLocaleDateString()}
                        </div>
                        <div className="timestamp-time">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="user-cell">
                        <div className="user-avatar">
                          {log.username.substring(0, 2).toUpperCase()}
                        </div>
                        <span>{log.username}</span>
                      </div>
                    </td>
                    <td>
                      <div className="action-cell">
                        {getActionIcon(log.action)}
                        <span className={`badge ${getActionBadgeClass(log.action)}`}>
                          {log.action}
                        </span>
                      </div>
                    </td>
                    <td>
                      <code className="resource-code">{log.resource}</code>
                    </td>
                    <td>
                      <span className={`badge ${log.success ? 'badge-success' : 'badge-error'}`}>
                        {log.success ? (
                          <>
                            <RiCheckLine />
                            Success
                          </>
                        ) : (
                          <>
                            <RiCloseLine />
                            Failed
                          </>
                        )}
                      </span>
                    </td>
                    <td>
                      <code className="ip-address">{log.ip_address}</code>
                    </td>
                    <td>
                      <div className="details-cell">
                        {log.details && Object.keys(log.details).length > 0 ? (
                          <details className="details-expandable">
                            <summary>View Details</summary>
                            <pre className="details-content">
                              {JSON.stringify(log.details, null, 2)}
                            </pre>
                          </details>
                        ) : (
                          <span className="text-muted">No details</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <button 
                        className="btn btn-sm btn-secondary"
                        title="View full log details"
                      >
                        <RiEyeLine />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="table-pagination">
            <button 
              className="btn btn-sm btn-secondary"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(currentPage - 1)}
            >
              Previous
            </button>
            
            <span className="pagination-info">
              Page {currentPage} of {totalPages}
            </span>
            
            <button 
              className="btn btn-sm btn-secondary"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuditLogs;