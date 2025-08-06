import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Area, AreaChart
} from 'recharts';

// Color palettes for charts
const COLORS = {
  primary: ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'],
  levels: {
    ERROR: '#e74c3c',
    WARNING: '#f39c12', 
    INFO: '#3498db',
    DEBUG: '#95a5a6',
    CRITICAL: '#c0392b'
  },
  sources: ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe', '#a8edea', '#fed6e3']
};

export const LogLevelsBarChart = ({ data }) => {
  const chartData = data.map(item => ({
    level: item.name,
    count: item.count,
    fill: COLORS.levels[item.name] || '#667eea'
  }));

  return (
    <div className="chart-container">
      <h3 style={{ textAlign: 'center', marginBottom: '1rem' }}>Log Levels Distribution</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="level" />
          <YAxis />
          <Tooltip 
            formatter={(value, name) => [value.toLocaleString(), 'Count']}
            labelStyle={{ color: '#333' }}
          />
          <Bar dataKey="count" fill="#667eea" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const SourcesBarChart = ({ data }) => {
  const chartData = data.slice(0, 10).map((item, index) => ({
    source: item.name.length > 15 ? item.name.substring(0, 15) + '...' : item.name,
    fullName: item.name,
    count: item.count,
    fill: COLORS.sources[index % COLORS.sources.length]
  }));

  return (
    <div className="chart-container">
      <h3 style={{ textAlign: 'center', marginBottom: '1rem' }}>Top Log Sources</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="source" 
            angle={-45}
            textAnchor="end"
            height={80}
            fontSize={12}
          />
          <YAxis />
          <Tooltip 
            formatter={(value, name) => [value.toLocaleString(), 'Count']}
            labelFormatter={(label, payload) => {
              const item = payload?.[0]?.payload;
              return item ? item.fullName : label;
            }}
            labelStyle={{ color: '#333' }}
          />
          <Bar dataKey="count" fill="#764ba2" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const LogLevelsPieChart = ({ data }) => {
  const chartData = data.map(item => ({
    name: item.name,
    value: item.count,
    fill: COLORS.levels[item.name] || '#667eea'
  }));

  const renderLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, name }) => {
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    if (percent < 0.05) return null; // Don't show labels for very small slices

    return (
      <text 
        x={x} 
        y={y} 
        fill="white" 
        textAnchor={x > cx ? 'start' : 'end'} 
        dominantBaseline="central"
        fontSize={12}
        fontWeight="bold"
      >
        {`${name}`}
      </text>
    );
  };

  return (
    <div className="chart-container">
      <h3 style={{ textAlign: 'center', marginBottom: '1rem' }}>Log Levels Distribution</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={renderLabel}
            outerRadius={100}
            fill="#8884d8"
            dataKey="value"
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.fill} />
            ))}
          </Pie>
          <Tooltip 
            formatter={(value, name) => [value.toLocaleString(), name]}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export const SourcesPieChart = ({ data }) => {
  // Show top 8 sources, group others as "Others"
  const topSources = data.slice(0, 8);
  const otherCount = data.slice(8).reduce((sum, item) => sum + item.count, 0);
  
  const chartData = topSources.map((item, index) => ({
    name: item.name.length > 20 ? item.name.substring(0, 20) + '...' : item.name,
    value: item.count,
    fill: COLORS.sources[index % COLORS.sources.length]
  }));

  if (otherCount > 0) {
    chartData.push({
      name: 'Others',
      value: otherCount,
      fill: '#95a5a6'
    });
  }

  return (
    <div className="chart-container">
      <h3 style={{ textAlign: 'center', marginBottom: '1rem' }}>Sources Distribution</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            outerRadius={100}
            fill="#8884d8"
            dataKey="value"
            label={({ name, percent }) => 
              percent > 0.05 ? `${(percent * 100).toFixed(0)}%` : ''
            }
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.fill} />
            ))}
          </Pie>
          <Tooltip 
            formatter={(value, name) => [value.toLocaleString(), name]}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export const LogVolumeChart = ({ data }) => {
  const chartData = data.map(point => ({
    time: new Date(point.timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    }),
    fullTime: new Date(point.timestamp).toLocaleString(),
    count: point.count
  }));

  return (
    <div className="chart-container">
      <h3 style={{ textAlign: 'center', marginBottom: '1rem' }}>Log Volume Trend (24 Hours)</h3>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <defs>
            <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#667eea" stopOpacity={0.8}/>
              <stop offset="95%" stopColor="#667eea" stopOpacity={0.1}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="time" 
            tick={{ fontSize: 12 }}
            interval="preserveStartEnd"
          />
          <YAxis />
          <Tooltip 
            formatter={(value, name) => [value.toLocaleString(), 'Log Count']}
            labelFormatter={(label, payload) => {
              const item = payload?.[0]?.payload;
              return item ? item.fullTime : label;
            }}
          />
          <Area 
            type="monotone" 
            dataKey="count" 
            stroke="#667eea" 
            fillOpacity={1} 
            fill="url(#colorVolume)" 
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const TopErrorsTable = ({ data }) => {
  return (
    <div className="chart-container">
      <h3 style={{ textAlign: 'center', marginBottom: '1rem' }}>Top Error Messages</h3>
      <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
        <table className="log-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Error Message</th>
              <th>Count</th>
              <th>Last Seen</th>
            </tr>
          </thead>
          <tbody>
            {data.map((error, index) => (
              <tr key={index} style={{ cursor: 'pointer' }} title="Click to search for this error">
                <td style={{ textAlign: 'center', fontWeight: 'bold' }}>#{index + 1}</td>
                <td>
                  <div style={{ 
                    maxWidth: '300px', 
                    overflow: 'hidden', 
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    fontFamily: 'monospace',
                    fontSize: '0.9rem'
                  }}>
                    {error.message}
                  </div>
                </td>
                <td style={{ textAlign: 'center' }}>
                  <span style={{ 
                    background: '#fee',
                    color: '#c53030',
                    padding: '0.25rem 0.5rem',
                    borderRadius: '4px',
                    fontWeight: 'bold'
                  }}>
                    {error.count.toLocaleString()}
                  </span>
                </td>
                <td style={{ fontSize: '0.8rem', color: '#666' }}>
                  {error.lastSeen ? new Date(error.lastSeen).toLocaleString() : 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default {
  LogLevelsBarChart,
  SourcesBarChart,
  LogLevelsPieChart,
  SourcesPieChart,
  LogVolumeChart,
  TopErrorsTable
};