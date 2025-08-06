import React, { useState, useRef, useEffect } from 'react';
import { 
  RiMenuLine,
  RiNotificationLine,
  RiSettingsLine,
  RiLogoutBoxLine,
  RiUserLine,
  RiShieldCheckLine,
  RiRefreshLine
} from 'react-icons/ri';

const Header = ({ user, onLogout, systemHealth, sidebarCollapsed, onToggleSidebar }) => {
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const userMenuRef = useRef(null);
  const notificationsRef = useRef(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getHealthStatus = () => {
    if (systemHealth?.status === 'ok') {
      return { type: 'healthy', text: 'All Systems Operational' };
    } else if (systemHealth?.status === 'warning') {
      return { type: 'warning', text: 'System Issues Detected' };
    } else {
      return { type: 'error', text: 'System Offline' };
    }
  };

  const healthStatus = getHealthStatus();

  const handleRefresh = () => {
    window.location.reload();
  };

  const getUserInitials = () => {
    if (user?.username) {
      return user.username.substring(0, 2).toUpperCase();
    }
    return 'U';
  };

  return (
    <header className="header">
      <div className="header-left">
        <button
          className="sidebar-toggle"
          onClick={onToggleSidebar}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <RiMenuLine size={20} />
        </button>

        <a href="/dashboard" className="header-logo">
          <div className="header-logo-icon">LA</div>
          <span>Log Analyzer</span>
        </a>
      </div>

      <div className="header-right">
        {/* System Health Indicator */}
        <div className={`system-health ${healthStatus.type}`}>
          <div className="health-indicator"></div>
          <span>{healthStatus.text}</span>
        </div>

        {/* Refresh Button */}
        <button
          className="btn btn-secondary btn-sm"
          onClick={handleRefresh}
          title="Refresh page"
        >
          <RiRefreshLine size={16} />
        </button>

        {/* Notifications */}
        <div className="header-notifications" ref={notificationsRef}>
          <button
            className="notification-toggle"
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            title="Notifications"
          >
            <RiNotificationLine size={20} />
            {/* Notification badge */}
            <span className="notification-badge">3</span>
          </button>

          {notificationsOpen && (
            <div className="notifications-dropdown">
              <div className="notifications-header">
                <h3>Recent Notifications</h3>
                <button className="btn btn-sm btn-secondary">
                  Mark all as read
                </button>
              </div>
              <div className="notifications-list">
                <div className="notification-item unread">
                  <div className="notification-icon error">
                    <RiShieldCheckLine size={16} />
                  </div>
                  <div className="notification-content">
                    <div className="notification-title">Security Alert</div>
                    <div className="notification-message">
                      Multiple failed login attempts detected
                    </div>
                    <div className="notification-time">2 minutes ago</div>
                  </div>
                </div>
                <div className="notification-item unread">
                  <div className="notification-icon warning">
                    <RiShieldCheckLine size={16} />
                  </div>
                  <div className="notification-content">
                    <div className="notification-title">High Log Volume</div>
                    <div className="notification-message">
                      Log ingestion rate exceeded threshold
                    </div>
                    <div className="notification-time">15 minutes ago</div>
                  </div>
                </div>
                <div className="notification-item">
                  <div className="notification-icon success">
                    <RiShieldCheckLine size={16} />
                  </div>
                  <div className="notification-content">
                    <div className="notification-title">System Update</div>
                    <div className="notification-message">
                      Log analyzer updated successfully
                    </div>
                    <div className="notification-time">1 hour ago</div>
                  </div>
                </div>
              </div>
              <div className="notifications-footer">
                <a href="/notifications" className="view-all-link">
                  View all notifications
                </a>
              </div>
            </div>
          )}
        </div>

        {/* User Menu */}
        <div className="user-menu" ref={userMenuRef}>
          <button
            className="user-avatar"
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            title={`${user?.username} (${user?.role})`}
          >
            {getUserInitials()}
          </button>

          {userMenuOpen && (
            <div className="user-menu-dropdown">
              <div className="user-menu-header">
                <div className="user-menu-info">
                  <div className="user-menu-name">{user?.username}</div>
                  <div className="user-menu-email">{user?.email}</div>
                  <div className="user-menu-role">
                    <span className={`badge badge-${user?.role === 'Administrator' ? 'primary' : 'secondary'}`}>
                      {user?.role}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="user-menu-divider"></div>
              
              <div className="user-menu-items">
                <a href="/profile" className="user-menu-item">
                  <RiUserLine size={16} />
                  <span>Profile Settings</span>
                </a>
                <a href="/preferences" className="user-menu-item">
                  <RiSettingsLine size={16} />
                  <span>Preferences</span>
                </a>
              </div>
              
              <div className="user-menu-divider"></div>
              
              <button
                className="user-menu-item logout-item"
                onClick={onLogout}
              >
                <RiLogoutBoxLine size={16} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;