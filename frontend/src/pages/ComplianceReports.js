import React, { useState, useEffect } from 'react';
import { 
  RiFileShieldLine,
  RiDownloadLine,
  RiCalendarLine,
  RiFilterLine,
  RiSearchLine,
  RiEyeLine,
  RiCheckboxCircleLine,
  RiErrorWarningLine,
  RiTimeLine
} from 'react-icons/ri';

const ComplianceReports = ({ user }) => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedStandard, setSelectedStandard] = useState('');
  const [dateRange, setDateRange] = useState('7d');

  // Mock compliance standards and their requirements
  const complianceStandards = [
    {
      id: 'pci-dss',
      name: 'PCI DSS',
      description: 'Payment Card Industry Data Security Standard',
      color: '#2563eb',
      requirements: 12
    },
    {
      id: 'hipaa',
      name: 'HIPAA',
      description: 'Health Insurance Portability and Accountability Act',
      color: '#10b981',
      requirements: 18
    },
    {
      id: 'gdpr',
      name: 'GDPR',
      description: 'General Data Protection Regulation',
      color: '#8b5cf6',
      requirements: 15
    },
    {
      id: 'sox',
      name: 'SOX',
      description: 'Sarbanes-Oxley Act',
      color: '#f59e0b',
      requirements: 11
    },
    {
      id: 'iso27001',
      name: 'ISO 27001',
      description: 'Information Security Management',
      color: '#ef4444',
      requirements: 14
    }
  ];

  const mockReports = [
    {
      id: 1,
      name: 'PCI DSS Quarterly Assessment',
      standard: 'pci-dss',
      status: 'compliant',
      compliance: 95,
      lastGenerated: '2024-01-15T10:30:00Z',
      nextDue: '2024-04-15T10:30:00Z',
      violations: 2,
      findings: 5
    },
    {
      id: 2,
      name: 'HIPAA Security Rule Audit',
      standard: 'hipaa',
      status: 'non-compliant',
      compliance: 78,
      lastGenerated: '2024-01-10T14:20:00Z',
      nextDue: '2024-02-10T14:20:00Z',
      violations: 8,
      findings: 12
    },
    {
      id: 3,
      name: 'GDPR Data Processing Report',
      standard: 'gdpr',
      status: 'compliant',
      compliance: 98,
      lastGenerated: '2024-01-20T09:15:00Z',
      nextDue: '2024-04-20T09:15:00Z',
      violations: 1,
      findings: 2
    }
  ];

  useEffect(() => {
    loadReports();
  }, [selectedStandard, dateRange]);

  const loadReports = async () => {
    setLoading(true);
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      let filteredReports = mockReports;
      if (selectedStandard) {
        filteredReports = mockReports.filter(report => report.standard === selectedStandard);
      }
      
      setReports(filteredReports);
    } catch (error) {
      console.error('Error loading reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'compliant':
        return <span className="badge badge-success">Compliant</span>;
      case 'non-compliant':
        return <span className="badge badge-error">Non-Compliant</span>;
      case 'pending':
        return <span className="badge badge-warning">Pending</span>;
      default:
        return <span className="badge badge-secondary">Unknown</span>;
    }
  };

  const getComplianceColor = (compliance) => {
    if (compliance >= 90) return '#10b981';
    if (compliance >= 70) return '#f59e0b';
    return '#ef4444';
  };

  const getStandardInfo = (standardId) => {
    return complianceStandards.find(s => s.id === standardId) || {};
  };

  return (
    <div className="compliance-reports">
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <RiFileShieldLine className="page-icon" />
          <div>
            <h1>Compliance Reports</h1>
            <p>Monitor compliance status and generate audit reports</p>
          </div>
        </div>
        
        <div className="page-actions">
          <button className="btn btn-primary">
            <RiDownloadLine />
            Export All Reports
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="filter-group">
          <RiFilterLine className="filter-icon" />
          <select
            value={selectedStandard}
            onChange={(e) => setSelectedStandard(e.target.value)}
            className="form-select"
          >
            <option value="">All Standards</option>
            {complianceStandards.map(standard => (
              <option key={standard.id} value={standard.id}>{standard.name}</option>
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
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
        </div>
      </div>

      {/* Compliance Standards Overview */}
      <div className="compliance-overview">
        <h2>Compliance Standards</h2>
        <div className="standards-grid">
          {complianceStandards.map(standard => {
            const report = reports.find(r => r.standard === standard.id);
            const compliance = report?.compliance || 0;
            
            return (
              <div key={standard.id} className="standard-card">
                <div className="standard-header">
                  <div 
                    className="standard-icon" 
                    style={{ backgroundColor: standard.color }}
                  >
                    <RiFileShieldLine />
                  </div>
                  <div className="standard-info">
                    <h3>{standard.name}</h3>
                    <p>{standard.description}</p>
                  </div>
                </div>
                
                <div className="standard-metrics">
                  <div className="compliance-score">
                    <div className="score-circle">
                      <svg viewBox="0 0 36 36" className="circular-chart">
                        <path
                          className="circle-bg"
                          d="M18 2.0845
                            a 15.9155 15.9155 0 0 1 0 31.831
                            a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path
                          className="circle"
                          strokeDasharray={`${compliance}, 100`}
                          stroke={getComplianceColor(compliance)}
                          d="M18 2.0845
                            a 15.9155 15.9155 0 0 1 0 31.831
                            a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <text x="18" y="20.35" className="percentage">
                          {compliance}%
                        </text>
                      </svg>
                    </div>
                    <span className="score-label">Compliance Score</span>
                  </div>
                  
                  <div className="standard-stats">
                    <div className="stat">
                      <span className="stat-value">{standard.requirements}</span>
                      <span className="stat-label">Requirements</span>
                    </div>
                    <div className="stat">
                      <span className="stat-value">{report?.violations || 0}</span>
                      <span className="stat-label">Violations</span>
                    </div>
                  </div>
                </div>
                
                <div className="standard-actions">
                  <button className="btn btn-sm btn-secondary">
                    <RiEyeLine />
                    View Details
                  </button>
                  <button className="btn btn-sm btn-primary">
                    <RiDownloadLine />
                    Export
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reports Table */}
      <div className="reports-section">
        <div className="section-header">
          <h2>Recent Reports</h2>
          <button className="btn btn-secondary">Generate New Report</button>
        </div>
        
        <div className="card">
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Report Name</th>
                  <th>Standard</th>
                  <th>Status</th>
                  <th>Compliance</th>
                  <th>Violations</th>
                  <th>Last Generated</th>
                  <th>Next Due</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="8" className="text-center">
                      <div className="loading-spinner"></div>
                      <span className="ml-2">Loading reports...</span>
                    </td>
                  </tr>
                ) : reports.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="text-center text-muted">
                      No reports found
                    </td>
                  </tr>
                ) : (
                  reports.map(report => {
                    const standard = getStandardInfo(report.standard);
                    return (
                      <tr key={report.id}>
                        <td>
                          <div className="report-name">
                            <RiFileShieldLine className="report-icon" />
                            <span>{report.name}</span>
                          </div>
                        </td>
                        <td>
                          <div className="standard-badge">
                            <div 
                              className="standard-color" 
                              style={{ backgroundColor: standard.color }}
                            ></div>
                            <span>{standard.name}</span>
                          </div>
                        </td>
                        <td>{getStatusBadge(report.status)}</td>
                        <td>
                          <div className="compliance-cell">
                            <div className="compliance-bar">
                              <div 
                                className="compliance-fill"
                                style={{ 
                                  width: `${report.compliance}%`,
                                  backgroundColor: getComplianceColor(report.compliance)
                                }}
                              ></div>
                            </div>
                            <span>{report.compliance}%</span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${report.violations > 0 ? 'badge-error' : 'badge-success'}`}>
                            {report.violations}
                          </span>
                        </td>
                        <td>
                          {new Date(report.lastGenerated).toLocaleDateString()}
                        </td>
                        <td>
                          <div className="due-date">
                            <RiTimeLine className="due-icon" />
                            {new Date(report.nextDue).toLocaleDateString()}
                          </div>
                        </td>
                        <td>
                          <div className="action-buttons">
                            <button className="btn btn-sm btn-secondary" title="View Report">
                              <RiEyeLine />
                            </button>
                            <button className="btn btn-sm btn-primary" title="Download Report">
                              <RiDownloadLine />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="quick-actions">
        <h2>Quick Actions</h2>
        <div className="actions-grid">
          <div className="action-card">
            <div className="action-icon success">
              <RiCheckboxCircleLine />
            </div>
            <div className="action-content">
              <h3>Schedule Audit</h3>
              <p>Schedule automated compliance audits</p>
              <button className="btn btn-sm btn-secondary">Configure</button>
            </div>
          </div>
          
          <div className="action-card">
            <div className="action-icon warning">
              <RiErrorWarningLine />
            </div>
            <div className="action-content">
              <h3>Review Violations</h3>
              <p>Review and resolve compliance violations</p>
              <button className="btn btn-sm btn-secondary">Review</button>
            </div>
          </div>
          
          <div className="action-card">
            <div className="action-icon primary">
              <RiDownloadLine />
            </div>
            <div className="action-content">
              <h3>Export Reports</h3>
              <p>Export compliance reports for external audit</p>
              <button className="btn btn-sm btn-secondary">Export</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ComplianceReports;