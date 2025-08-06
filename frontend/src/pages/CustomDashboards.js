import React, { useState, useEffect } from 'react';
import { logAnalyzerAPI } from '../services/api';
import { 
  LogLevelsBarChart, 
  SourcesBarChart, 
  LogLevelsPieChart, 
  SourcesPieChart, 
  LogVolumeChart,
  TopErrorsTable 
} from '../components/AdvancedCharts';
import { ExportButton } from '../components/ExportTools';

function CustomDashboards({ user }) {
  const [dashboards, setDashboards] = useState([]);
  const [currentDashboard, setCurrentDashboard] = useState(null);
  const [showCreateDashboard, setShowCreateDashboard] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Available widgets
  const availableWidgets = [
    { id: 'log-levels-bar', name: 'Log Levels Bar Chart', component: LogLevelsBarChart },
    { id: 'log-levels-pie', name: 'Log Levels Pie Chart', component: LogLevelsPieChart },
    { id: 'sources-bar', name: 'Sources Bar Chart', component: SourcesBarChart },
    { id: 'sources-pie', name: 'Sources Pie Chart', component: SourcesPieChart },
    { id: 'log-volume', name: 'Log Volume Trend', component: LogVolumeChart },
    { id: 'top-errors', name: 'Top Errors Table', component: TopErrorsTable }
  ];

  useEffect(() => {
    loadDashboards();
    loadDashboardData();
  }, []);

  const loadDashboards = () => {
    // In a real implementation, this would load from the backend
    const savedDashboards = JSON.parse(localStorage.getItem('customDashboards') || '[]');
    setDashboards(savedDashboards);
    
    if (savedDashboards.length > 0 && !currentDashboard) {
      setCurrentDashboard(savedDashboards[0]);
    }
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const response = await logAnalyzerAPI.getDashboardStats();
      setDashboardData(response.data);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const createDashboard = (formData) => {
    const newDashboard = {
      id: Date.now().toString(),
      name: formData.get('name'),
      description: formData.get('description'),
      widgets: [],
      layout: 'grid',
      created_by: user.username,
      created_at: new Date().toISOString(),
      is_public: formData.get('is_public') === 'on'
    };

    const updatedDashboards = [...dashboards, newDashboard];
    setDashboards(updatedDashboards);
    localStorage.setItem('customDashboards', JSON.stringify(updatedDashboards));
    
    setCurrentDashboard(newDashboard);
    setShowCreateDashboard(false);
  };

  const addWidget = (widgetId) => {
    if (!currentDashboard) return;

    const widget = {
      id: Date.now().toString(),
      type: widgetId,
      title: availableWidgets.find(w => w.id === widgetId)?.name || widgetId,
      position: { x: 0, y: 0, w: 6, h: 4 }
    };

    const updatedDashboard = {
      ...currentDashboard,
      widgets: [...currentDashboard.widgets, widget]
    };

    const updatedDashboards = dashboards.map(d => 
      d.id === currentDashboard.id ? updatedDashboard : d
    );

    setDashboards(updatedDashboards);
    setCurrentDashboard(updatedDashboard);
    localStorage.setItem('customDashboards', JSON.stringify(updatedDashboards));
  };

  const removeWidget = (widgetId) => {
    if (!currentDashboard) return;

    const updatedDashboard = {
      ...currentDashboard,
      widgets: currentDashboard.widgets.filter(w => w.id !== widgetId)
    };

    const updatedDashboards = dashboards.map(d => 
      d.id === currentDashboard.id ? updatedDashboard : d
    );

    setDashboards(updatedDashboards);
    setCurrentDashboard(updatedDashboard);
    localStorage.setItem('customDashboards', JSON.stringify(updatedDashboards));
  };

  const deleteDashboard = (dashboardId) => {
    if (window.confirm('Are you sure you want to delete this dashboard?')) {
      const updatedDashboards = dashboards.filter(d => d.id !== dashboardId);
      setDashboards(updatedDashboards);
      localStorage.setItem('customDashboards', JSON.stringify(updatedDashboards));
      
      if (currentDashboard?.id === dashboardId) {
        setCurrentDashboard(updatedDashboards[0] || null);
      }
    }
  };

  const renderWidget = (widget) => {
    const WidgetComponent = availableWidgets.find(w => w.id === widget.type)?.component;
    
    if (!WidgetComponent || !dashboardData) {
      return <div>Loading widget...</div>;
    }

    let data = [];
    switch (widget.type) {
      case 'log-levels-bar':
      case 'log-levels-pie':
        data = [
          { name: 'ERROR', count: dashboardData.error_count || 0 },
          { name: 'WARNING', count: dashboardData.warning_count || 0 },
          { name: 'INFO', count: dashboardData.info_count || 0 }
        ];
        break;
      case 'sources-bar':
      case 'sources-pie':
        data = dashboardData.sources || [];
        break;
      case 'log-volume':
        data = dashboardData.log_trend || [];
        break;
      case 'top-errors':
        data = dashboardData.recent_errors?.slice(0, 10) || [];
        break;
      default:
        data = [];
    }

    return <WidgetComponent data={data} />;
  };

  return (
    <div className="custom-dashboards">
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2>📋 Custom Dashboards</h2>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button
              className="btn btn-primary"
              onClick={() => setShowCreateDashboard(true)}
            >
              ➕ Create Dashboard
            </button>
            <button
              className="btn btn-secondary"
              onClick={loadDashboardData}
              disabled={loading}
            >
              {loading ? '🔄 Loading...' : '🔄 Refresh Data'}
            </button>
          </div>
        </div>

        {/* Dashboard Selector */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1rem' }}>
            <label style={{ fontWeight: '500' }}>Select Dashboard:</label>
            <select
              className="form-control"
              style={{ width: 'auto', minWidth: '200px' }}
              value={currentDashboard?.id || ''}
              onChange={(e) => {
                const dashboard = dashboards.find(d => d.id === e.target.value);
                setCurrentDashboard(dashboard);
              }}
            >
              <option value="">Choose a dashboard...</option>
              {dashboards.map(dashboard => (
                <option key={dashboard.id} value={dashboard.id}>
                  {dashboard.name} ({dashboard.widgets.length} widgets)
                </option>
              ))}
            </select>
            {currentDashboard && (
              <>
                <ExportButton
                  data={dashboardData}
                  filename={`custom-dashboard-${currentDashboard.name}`}
                  type="dashboard-pdf"
                  title={`Custom Dashboard: ${currentDashboard.name}`}
                />
                <button
                  className="btn btn-secondary"
                  onClick={() => deleteDashboard(currentDashboard.id)}
                  style={{ color: '#e74c3c' }}
                >
                  🗑️ Delete
                </button>
              </>
            )}
          </div>
        </div>

        {/* Dashboard Content */}
        {!currentDashboard ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#666' }}>
            <h3>No Dashboard Selected</h3>
            <p>Create a new dashboard or select an existing one to get started.</p>
            <button
              className="btn btn-primary"
              onClick={() => setShowCreateDashboard(true)}
            >
              Create Your First Dashboard
            </button>
          </div>
        ) : (
          <div>
            {/* Dashboard Header */}
            <div style={{ 
              padding: '1rem', 
              backgroundColor: '#f8f9fa', 
              borderRadius: '6px', 
              marginBottom: '1.5rem' 
            }}>
              <h3 style={{ margin: 0, marginBottom: '0.5rem' }}>{currentDashboard.name}</h3>
              <p style={{ margin: 0, color: '#666' }}>{currentDashboard.description}</p>
              <div style={{ fontSize: '0.8rem', color: '#888', marginTop: '0.5rem' }}>
                Created by {currentDashboard.created_by} • {new Date(currentDashboard.created_at).toLocaleDateString()}
                {currentDashboard.is_public && <span style={{ marginLeft: '1rem', color: '#667eea' }}>🌐 Public</span>}
              </div>
            </div>

            {/* Widget Toolbar */}
            <div style={{ 
              padding: '1rem', 
              backgroundColor: '#fff', 
              border: '1px solid #ddd', 
              borderRadius: '6px', 
              marginBottom: '1.5rem' 
            }}>
              <h4 style={{ marginBottom: '1rem' }}>Add Widgets:</h4>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {availableWidgets.map(widget => (
                  <button
                    key={widget.id}
                    className="btn btn-secondary"
                    onClick={() => addWidget(widget.id)}
                    style={{ fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                  >
                    ➕ {widget.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Dashboard Widgets */}
            {currentDashboard.widgets.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
                <p>No widgets added yet. Use the buttons above to add widgets to your dashboard.</p>
              </div>
            ) : (
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', 
                gap: '1.5rem' 
              }}>
                {currentDashboard.widgets.map(widget => (
                  <div 
                    key={widget.id} 
                    className="card"
                    style={{ position: 'relative' }}
                  >
                    {/* Widget Header */}
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      marginBottom: '1rem',
                      paddingBottom: '0.5rem',
                      borderBottom: '1px solid #eee'
                    }}>
                      <h4 style={{ margin: 0 }}>{widget.title}</h4>
                      <button
                        onClick={() => removeWidget(widget.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#e74c3c',
                          cursor: 'pointer',
                          fontSize: '1.2rem'
                        }}
                        title="Remove widget"
                      >
                        ✕
                      </button>
                    </div>
                    
                    {/* Widget Content */}
                    {renderWidget(widget)}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Dashboard Modal */}
      {showCreateDashboard && (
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
            width: '500px'
          }}>
            <h3>📋 Create Custom Dashboard</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              createDashboard(new FormData(e.target));
            }}>
              <div className="form-group">
                <label>Dashboard Name *</label>
                <input
                  type="text"
                  name="name"
                  className="form-control"
                  placeholder="e.g., Operations Dashboard"
                  required
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  name="description"
                  className="form-control"
                  rows="3"
                  placeholder="Describe what this dashboard shows..."
                />
              </div>
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input type="checkbox" name="is_public" />
                  Make this dashboard public (visible to all users)
                </label>
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateDashboard(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Dashboard
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default CustomDashboards;