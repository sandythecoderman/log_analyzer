import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

// Import Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import LogSearch from './pages/LogSearch';
import AlertsManagement from './pages/AlertsManagement';
import UserManagement from './pages/UserManagement';
import ComplianceReports from './pages/ComplianceReports';
import SystemSettings from './pages/SystemSettings';
import AuditLogs from './pages/AuditLogs';
import ThreatIntelligence from './pages/ThreatIntelligence';
import RealtimeMonitoring from './pages/RealtimeMonitoring';

// Import Components
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import NotificationSystem from './components/NotificationSystem';
import LoadingSpinner from './components/LoadingSpinner';

// Import Services
import { authService } from './services/authService';
import { wsService } from './services/websocketService';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [systemHealth, setSystemHealth] = useState({ status: 'unknown' });

  useEffect(() => {
    // Check if user is already authenticated
    const token = localStorage.getItem('auth_token');
    if (token) {
      authService.verifyToken()
        .then(userData => {
          setUser(userData);
          initializeWebSocket();
        })
        .catch(() => {
          localStorage.removeItem('auth_token');
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setLoading(false);
    }

    // Check system health
    checkSystemHealth();
    const healthInterval = setInterval(checkSystemHealth, 30000); // Check every 30 seconds

    return () => {
      clearInterval(healthInterval);
      wsService.disconnect();
    };
  }, []);

  const initializeWebSocket = () => {
    wsService.connect();
    wsService.onMessage((data) => {
      if (data.type === 'alert') {
        setNotifications(prev => [...prev, {
          id: Date.now(),
          type: 'alert',
          title: 'Security Alert',
          message: data.message,
          severity: data.severity,
          timestamp: new Date()
        }]);
      } else if (data.type === 'system_health') {
        setSystemHealth(data.health);
      }
    });
  };

  const checkSystemHealth = async () => {
    try {
      const response = await fetch('/api/v1/health');
      const health = await response.json();
      setSystemHealth(health);
    } catch (error) {
      setSystemHealth({ status: 'error', message: 'Unable to connect to backend' });
    }
  };

  const handleLogin = (userData) => {
    setUser(userData);
    initializeWebSocket();
  };

  const handleLogout = () => {
    authService.logout();
    setUser(null);
    wsService.disconnect();
  };

  const removeNotification = (id) => {
    setNotifications(prev => prev.filter(notif => notif.id !== id));
  };

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  if (!user) {
    return (
      <Router>
        <div className="App">
          <Routes>
            <Route path="/login" element={<Login onLogin={handleLogin} />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </div>
      </Router>
    );
  }

  return (
    <Router>
      <div className="App">
        <Header 
          user={user} 
          onLogout={handleLogout}
          systemHealth={systemHealth}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
        
        <div className="app-layout">
          <Sidebar 
            user={user} 
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          />
          
          <main className={`main-content ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard user={user} />} />
              <Route path="/search" element={<LogSearch user={user} />} />
              <Route path="/alerts" element={<AlertsManagement user={user} />} />
              <Route path="/users" element={<UserManagement user={user} />} />
              <Route path="/compliance" element={<ComplianceReports user={user} />} />
              <Route path="/settings" element={<SystemSettings user={user} />} />
              <Route path="/audit" element={<AuditLogs user={user} />} />
              <Route path="/threats" element={<ThreatIntelligence user={user} />} />
              <Route path="/monitoring" element={<RealtimeMonitoring user={user} />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </main>
        </div>

        <NotificationSystem 
          notifications={notifications}
          onRemove={removeNotification}
        />
      </div>
    </Router>
  );
}

export default App;