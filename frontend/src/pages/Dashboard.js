import React, { useState, useEffect } from 'react';
import { 
  RiDashboardLine,
  RiAlarmWarningLine,
  RiDatabase2Line,
  RiEyeLine,
  RiShieldCheckLine,
  RiTrendingUpLine,
  RiUserLine,
  RiServerLine,
  RiArrowUpLine,
  RiArrowDownLine,
  RiRefreshLine,
  RiFullscreenLine,
  RiMoreLine
} from 'react-icons/ri';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';

const Dashboard = ({ user }) => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState('24h');

  useEffect(() => {
    loadDashboardData();
  }, [timeRange]);

  const loadDashboardData = async () => {
    try {
      setRefreshing(true);
      
      // Fetch dashboard stats
      const statsResponse = await fetch('/api/v1/dashboard/stats', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        }
      });
      
      if (!statsResponse.ok) {
        throw new Error('Failed to fetch dashboard data');
      }
      
      const stats = await statsResponse.json();
      
      // Fetch chart data
      const chartResponses = await Promise.all([
        fetch(`/api/v1/dashboard/charts?chart_type=line&time_range=${timeRange}`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('auth_token')}` }
        }),
        fetch(`/api/v1/dashboard/charts?chart_type=bar&time_range=${timeRange}`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('auth_token')}` }
        }),
        fetch(`/api/v1/dashboard/charts?chart_type=pie&time_range=${timeRange}`, {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('auth_token')}` }
        })
      ]);
      
      const [lineChart, barChart, pieChart] = await Promise.all(
        chartResponses.map(response => response.json())
      );
      
      setDashboardData({
        stats,
        charts: {
          logVolume: lineChart.data || [],
          logLevels: barChart.data || [],
          topSources: pieChart.data || []
        }
      });
      
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const formatNumber = (num) => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num?.toString() || '0';
  };

  const getLogLevelColor = (level) => {
    const colors = {
      'ERROR': '#ef4444',
      'WARNING': '#f59e0b',
      'INFO': '#10b981',
      'DEBUG': '#6366f1'
    };
    return colors[level] || '#64748b';
  };

  const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-error">
        <div className="error-message">
          <h3>Error loading dashboard</h3>
          <p>{error}</p>
          <button className="btn btn-primary" onClick={loadDashboardData}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      {/* Dashboard Header */}
      <div className="dashboard-header">
        <div className="dashboard-title">
          <RiDashboardLine className="dashboard-icon" />
          <div>
            <h1>Security Dashboard</h1>
            <p>Real-time overview of your log management system</p>
          </div>
        </div>
        
        <div className="dashboard-controls">
          <select 
            value={timeRange} 
            onChange={(e) => setTimeRange(e.target.value)}
            className="form-select"
          >
            <option value="1h">Last Hour</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
          
          <button 
            className="btn btn-secondary"
            onClick={loadDashboardData}
            disabled={refreshing}
          >
            <RiRefreshLine className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="metrics-grid">
        <div className="metric-card primary">
          <div className="metric-header">
            <div className="metric-icon">
              <RiDatabase2Line />
            </div>
            <div className="metric-trend up">
              <RiArrowUpLine />
              <span>+12%</span>
            </div>
          </div>
          <div className="metric-content">
            <div className="metric-value">{formatNumber(dashboardData?.stats?.total_logs)}</div>
            <div className="metric-label">Total Logs</div>
          </div>
        </div>

        <div className="metric-card error">
          <div className="metric-header">
            <div className="metric-icon">
              <RiAlarmWarningLine />
            </div>
            <div className="metric-trend down">
              <RiArrowDownLine />
              <span>-5%</span>
            </div>
          </div>
          <div className="metric-content">
            <div className="metric-value">{formatNumber(dashboardData?.stats?.error_count)}</div>
            <div className="metric-label">Error Events</div>
          </div>
        </div>

        <div className="metric-card warning">
          <div className="metric-header">
            <div className="metric-icon">
              <RiShieldCheckLine />
            </div>
            <div className="metric-trend up">
              <RiArrowUpLine />
              <span>+8%</span>
            </div>
          </div>
          <div className="metric-content">
            <div className="metric-value">{formatNumber(dashboardData?.stats?.warning_count)}</div>
            <div className="metric-label">Warnings</div>
          </div>
        </div>

        <div className="metric-card success">
          <div className="metric-header">
            <div className="metric-icon">
              <RiEyeLine />
            </div>
            <div className="metric-trend up">
              <RiArrowUpLine />
              <span>+15%</span>
            </div>
          </div>
          <div className="metric-content">
            <div className="metric-value">{dashboardData?.stats?.sources?.length || 0}</div>
            <div className="metric-label">Active Sources</div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="charts-grid">
        {/* Log Volume Trend */}
        <div className="chart-card large">
          <div className="chart-header">
            <div>
              <h3>Log Volume Trend</h3>
              <p>Event volume over time</p>
            </div>
            <div className="chart-actions">
              <button className="btn btn-sm btn-secondary">
                <RiFullscreenLine />
              </button>
              <button className="btn btn-sm btn-secondary">
                <RiMoreLine />
              </button>
            </div>
          </div>
          <div className="chart-content">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={dashboardData?.charts?.logVolume}>
                <defs>
                  <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="timestamp" stroke="#64748b" />
                <YAxis stroke="#64748b" />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                  }}
                />
                <Area 
                  type="monotone" 
                  dataKey="count" 
                  stroke="#2563eb" 
                  fillOpacity={1} 
                  fill="url(#colorVolume)" 
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Log Levels Distribution */}
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <h3>Log Levels</h3>
              <p>Distribution by severity</p>
            </div>
          </div>
          <div className="chart-content">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={dashboardData?.charts?.logLevels}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="level" stroke="#64748b" />
                <YAxis stroke="#64748b" />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px'
                  }}
                />
                <Bar 
                  dataKey="count" 
                  fill={(entry) => getLogLevelColor(entry.level)}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Sources */}
        <div className="chart-card">
          <div className="chart-header">
            <div>
              <h3>Top Sources</h3>
              <p>Most active log sources</p>
            </div>
          </div>
          <div className="chart-content">
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={dashboardData?.charts?.topSources}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="count"
                >
                  {dashboardData?.charts?.topSources?.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="activity-section">
        <div className="activity-header">
          <h3>Recent Activity</h3>
          <button className="btn btn-sm btn-secondary">View All</button>
        </div>
        
        <div className="activity-grid">
          {/* Recent Errors */}
          <div className="activity-card">
            <div className="activity-card-header">
              <h4>Recent Errors</h4>
              <span className="badge badge-error">{dashboardData?.stats?.recent_errors?.length || 0}</span>
            </div>
            <div className="activity-list">
              {dashboardData?.stats?.recent_errors?.slice(0, 5)?.map((error, index) => (
                <div key={index} className="activity-item">
                  <div className="activity-icon error">
                    <RiAlarmWarningLine />
                  </div>
                  <div className="activity-content">
                    <div className="activity-title">{error.message}</div>
                    <div className="activity-meta">
                      <span>{error.source}</span>
                      <span>{new Date(error.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                </div>
              )) || (
                <div className="activity-empty">
                  <p>No recent errors</p>
                </div>
              )}
            </div>
          </div>

          {/* System Health */}
          <div className="activity-card">
            <div className="activity-card-header">
              <h4>System Health</h4>
              <span className="badge badge-success">Healthy</span>
            </div>
            <div className="health-metrics">
              <div className="health-metric">
                <div className="health-metric-icon">
                  <RiServerLine />
                </div>
                <div className="health-metric-content">
                  <div className="health-metric-label">CPU Usage</div>
                  <div className="health-metric-value">45%</div>
                </div>
              </div>
              <div className="health-metric">
                <div className="health-metric-icon">
                  <RiDatabase2Line />
                </div>
                <div className="health-metric-content">
                  <div className="health-metric-label">Memory Usage</div>
                  <div className="health-metric-value">62%</div>
                </div>
              </div>
              <div className="health-metric">
                <div className="health-metric-icon">
                  <RiTrendingUpLine />
                </div>
                <div className="health-metric-content">
                  <div className="health-metric-label">Disk Usage</div>
                  <div className="health-metric-value">38%</div>
                </div>
              </div>
            </div>
          </div>

          {/* Active Users */}
          <div className="activity-card">
            <div className="activity-card-header">
              <h4>Active Users</h4>
              <span className="badge badge-primary">12</span>
            </div>
            <div className="users-list">
              <div className="user-item">
                <div className="user-avatar">AD</div>
                <div className="user-info">
                  <div className="user-name">Admin User</div>
                  <div className="user-status online">Online</div>
                </div>
              </div>
              <div className="user-item">
                <div className="user-avatar">AN</div>
                <div className="user-info">
                  <div className="user-name">Analyst User</div>
                  <div className="user-status online">Online</div>
                </div>
              </div>
              <div className="user-item">
                <div className="user-avatar">VW</div>
                <div className="user-info">
                  <div className="user-name">Viewer User</div>
                  <div className="user-status away">Away</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;