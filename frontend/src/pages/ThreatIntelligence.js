import React, { useState, useEffect } from 'react';
import { 
  RiShieldCheckLine,
  RiAlarmWarningLine,
  RiGlobalLine,
  RiEyeLine,
  RiRefreshLine,
  RiFilterLine,
  RiSearchLine,
  RiMapPinLine,
  RiTimeLine,
  RiBarChartBoxLine
} from 'react-icons/ri';

const ThreatIntelligence = ({ user }) => {
  const [threats, setThreats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  // Mock threat data
  const mockThreats = [
    {
      id: 1,
      ip: '192.168.1.45',
      hostname: 'suspicious-host.example.com',
      severity: 'high',
      category: 'malware',
      threat_type: 'Trojan.Generic',
      first_seen: '2024-01-15T10:30:00Z',
      last_seen: '2024-01-15T14:30:00Z',
      country: 'RU',
      reputation_score: 95,
      description: 'Known malware command and control server',
      indicators: ['HTTP POST to /admin/upload.php', 'Unusual outbound traffic']
    },
    {
      id: 2,
      ip: '10.0.0.127',
      hostname: 'internal-compromised.local',
      severity: 'critical',
      category: 'data_exfiltration',
      threat_type: 'Data Theft',
      first_seen: '2024-01-15T08:15:00Z',
      last_seen: '2024-01-15T15:20:00Z',
      country: 'US',
      reputation_score: 88,
      description: 'Internal host showing signs of data exfiltration',
      indicators: ['Large data uploads during off-hours', 'Access to sensitive databases']
    },
    {
      id: 3,
      ip: '203.45.67.89',
      hostname: 'scanner.badactor.net',
      severity: 'medium',
      category: 'reconnaissance',
      threat_type: 'Port Scanner',
      first_seen: '2024-01-15T12:00:00Z',
      last_seen: '2024-01-15T12:45:00Z',
      country: 'CN',
      reputation_score: 72,
      description: 'Automated port scanning activity detected',
      indicators: ['Sequential port scanning', 'Failed authentication attempts']
    }
  ];

  const threatCategories = [
    'malware',
    'phishing',
    'data_exfiltration', 
    'reconnaissance',
    'brute_force',
    'ddos',
    'injection',
    'insider_threat'
  ];

  const severityLevels = ['low', 'medium', 'high', 'critical'];

  useEffect(() => {
    loadThreats();
  }, []);

  const loadThreats = async () => {
    setLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      setThreats(mockThreats);
    } catch (error) {
      console.error('Error loading threats:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return '#dc2626';
      case 'high': return '#ea580c';
      case 'medium': return '#d97706';
      case 'low': return '#65a30d';
      default: return '#6b7280';
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'critical':
      case 'high':
        return <RiAlarmWarningLine />;
      default:
        return <RiShieldCheckLine />;
    }
  };

  const getCategoryBadgeClass = (category) => {
    switch (category) {
      case 'malware': return 'badge-error';
      case 'data_exfiltration': return 'badge-error';
      case 'phishing': return 'badge-warning';
      case 'reconnaissance': return 'badge-warning';
      case 'brute_force': return 'badge-warning';
      default: return 'badge-secondary';
    }
  };

  const getCountryFlag = (countryCode) => {
    // In a real implementation, you'd use a flag library or API
    const flags = {
      'US': '🇺🇸',
      'RU': '🇷🇺', 
      'CN': '🇨🇳',
      'DE': '🇩🇪',
      'FR': '🇫🇷'
    };
    return flags[countryCode] || '🌍';
  };

  const filteredThreats = threats.filter(threat => {
    const matchesSearch = !searchTerm || 
      threat.ip.includes(searchTerm) ||
      threat.hostname.toLowerCase().includes(searchTerm.toLowerCase()) ||
      threat.threat_type.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesSeverity = !selectedSeverity || threat.severity === selectedSeverity;
    const matchesCategory = !selectedCategory || threat.category === selectedCategory;
    
    return matchesSearch && matchesSeverity && matchesCategory;
  });

  const threatStats = {
    total: threats.length,
    critical: threats.filter(t => t.severity === 'critical').length,
    high: threats.filter(t => t.severity === 'high').length,
    medium: threats.filter(t => t.severity === 'medium').length,
    low: threats.filter(t => t.severity === 'low').length
  };

  return (
    <div className="threat-intelligence">
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <RiShieldCheckLine className="page-icon" />
          <div>
            <h1>Threat Intelligence</h1>
            <p>Monitor and analyze security threats in real-time</p>
          </div>
        </div>
        
        <div className="page-actions">
          <button 
            className="btn btn-secondary"
            onClick={loadThreats}
            disabled={loading}
          >
            <RiRefreshLine className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Threat Statistics */}
      <div className="threat-stats">
        <div className="stat-card total">
          <div className="stat-icon">
            <RiShieldCheckLine />
          </div>
          <div className="stat-content">
            <div className="stat-value">{threatStats.total}</div>
            <div className="stat-label">Total Threats</div>
          </div>
        </div>
        
        <div className="stat-card critical">
          <div className="stat-icon">
            <RiAlarmWarningLine />
          </div>
          <div className="stat-content">
            <div className="stat-value">{threatStats.critical}</div>
            <div className="stat-label">Critical</div>
          </div>
        </div>
        
        <div className="stat-card high">
          <div className="stat-icon">
            <RiAlarmWarningLine />
          </div>
          <div className="stat-content">
            <div className="stat-value">{threatStats.high}</div>
            <div className="stat-label">High</div>
          </div>
        </div>
        
        <div className="stat-card medium">
          <div className="stat-icon">
            <RiShieldCheckLine />
          </div>
          <div className="stat-content">
            <div className="stat-value">{threatStats.medium}</div>
            <div className="stat-label">Medium</div>
          </div>
        </div>
        
        <div className="stat-card low">
          <div className="stat-icon">
            <RiShieldCheckLine />
          </div>
          <div className="stat-content">
            <div className="stat-value">{threatStats.low}</div>
            <div className="stat-label">Low</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-box">
          <RiSearchLine className="search-icon" />
          <input
            type="text"
            placeholder="Search threats by IP, hostname, or type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="form-input"
          />
        </div>
        
        <div className="filter-group">
          <RiFilterLine className="filter-icon" />
          <select
            value={selectedSeverity}
            onChange={(e) => setSelectedSeverity(e.target.value)}
            className="form-select"
          >
            <option value="">All Severities</option>
            {severityLevels.map(severity => (
              <option key={severity} value={severity}>
                {severity.charAt(0).toUpperCase() + severity.slice(1)}
              </option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <RiFilterLine className="filter-icon" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="form-select"
          >
            <option value="">All Categories</option>
            {threatCategories.map(category => (
              <option key={category} value={category}>
                {category.replace('_', ' ').toUpperCase()}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Threats Table */}
      <div className="card">
        <div className="card-header">
          <h3>Active Threats</h3>
          <p>Real-time threat detection and analysis</p>
        </div>
        
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Threat</th>
                <th>Severity</th>
                <th>Category</th>
                <th>Location</th>
                <th>Reputation</th>
                <th>Timeline</th>
                <th>Indicators</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center">
                    <div className="loading-spinner"></div>
                    <span className="ml-2">Loading threats...</span>
                  </td>
                </tr>
              ) : filteredThreats.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center text-muted">
                    No threats found
                  </td>
                </tr>
              ) : (
                filteredThreats.map(threat => (
                  <tr key={threat.id}>
                    <td>
                      <div className="threat-cell">
                        <div className="threat-info">
                          <div className="threat-ip">
                            <code>{threat.ip}</code>
                          </div>
                          <div className="threat-hostname text-muted">
                            {threat.hostname}
                          </div>
                          <div className="threat-type text-sm">
                            {threat.threat_type}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="severity-cell">
                        <div 
                          className="severity-indicator"
                          style={{ color: getSeverityColor(threat.severity) }}
                        >
                          {getSeverityIcon(threat.severity)}
                        </div>
                        <span 
                          className={`badge badge-${threat.severity === 'critical' || threat.severity === 'high' ? 'error' : 'warning'}`}
                        >
                          {threat.severity.toUpperCase()}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${getCategoryBadgeClass(threat.category)}`}>
                        {threat.category.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <div className="location-cell">
                        <span className="country-flag">
                          {getCountryFlag(threat.country)}
                        </span>
                        <span className="country-code">{threat.country}</span>
                      </div>
                    </td>
                    <td>
                      <div className="reputation-cell">
                        <div className="reputation-bar">
                          <div 
                            className="reputation-fill"
                            style={{ 
                              width: `${threat.reputation_score}%`,
                              backgroundColor: getSeverityColor(
                                threat.reputation_score > 80 ? 'high' : 
                                threat.reputation_score > 60 ? 'medium' : 'low'
                              )
                            }}
                          ></div>
                        </div>
                        <span className="reputation-score">{threat.reputation_score}/100</span>
                      </div>
                    </td>
                    <td>
                      <div className="timeline-cell">
                        <div className="timeline-item">
                          <RiTimeLine className="timeline-icon" />
                          <span className="timeline-label">First:</span>
                          <span className="timeline-value">
                            {new Date(threat.first_seen).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="timeline-item">
                          <RiTimeLine className="timeline-icon" />
                          <span className="timeline-label">Last:</span>
                          <span className="timeline-value">
                            {new Date(threat.last_seen).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="indicators-cell">
                        <span className="indicator-count">
                          {threat.indicators.length} indicators
                        </span>
                        <details className="indicators-details">
                          <summary>View</summary>
                          <ul className="indicators-list">
                            {threat.indicators.map((indicator, index) => (
                              <li key={index} className="indicator-item">
                                {indicator}
                              </li>
                            ))}
                          </ul>
                        </details>
                      </div>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button 
                          className="btn btn-sm btn-secondary"
                          title="View threat details"
                        >
                          <RiEyeLine />
                        </button>
                        <button 
                          className="btn btn-sm btn-warning"
                          title="Block threat"
                        >
                          <RiShieldCheckLine />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Threat Map and Analytics */}
      <div className="threat-analytics">
        <div className="analytics-grid">
          {/* Threat Sources Map */}
          <div className="analytics-card">
            <div className="analytics-header">
              <h3>Threat Origins</h3>
              <RiGlobalLine className="analytics-icon" />
            </div>
            <div className="analytics-content">
              <div className="world-map-placeholder">
                <RiMapPinLine className="map-icon" />
                <p>Interactive threat map would be displayed here</p>
                <div className="top-countries">
                  <h4>Top Threat Origins:</h4>
                  <div className="country-list">
                    <div className="country-item">🇷🇺 Russia - 45%</div>
                    <div className="country-item">🇨🇳 China - 32%</div>
                    <div className="country-item">🇺🇸 USA - 15%</div>
                    <div className="country-item">🇩🇪 Germany - 8%</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Threat Trends */}
          <div className="analytics-card">
            <div className="analytics-header">
              <h3>Threat Trends</h3>
              <RiBarChartBoxLine className="analytics-icon" />
            </div>
            <div className="analytics-content">
              <div className="trend-chart-placeholder">
                <p>Threat trend charts would be displayed here</p>
                <div className="trend-summary">
                  <div className="trend-item">
                    <span className="trend-label">Malware:</span>
                    <span className="trend-value increase">+15%</span>
                  </div>
                  <div className="trend-item">
                    <span className="trend-label">Phishing:</span>
                    <span className="trend-value increase">+8%</span>
                  </div>
                  <div className="trend-item">
                    <span className="trend-label">DDoS:</span>
                    <span className="trend-value decrease">-5%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThreatIntelligence;