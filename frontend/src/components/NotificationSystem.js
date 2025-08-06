import React, { useState, useEffect, useContext, createContext } from 'react';
import { formatDistanceToNow } from 'date-fns';

// Notification Context
const NotificationContext = createContext();

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};

// Notification Provider
export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const addNotification = (notification) => {
    const newNotification = {
      id: Date.now() + Math.random(),
      timestamp: new Date(),
      read: false,
      ...notification
    };

    setNotifications(prev => [newNotification, ...prev]);
    setUnreadCount(prev => prev + 1);

    // Auto-remove notification after 10 seconds if it's not persistent
    if (!notification.persistent) {
      setTimeout(() => {
        removeNotification(newNotification.id);
      }, 10000);
    }
  };

  const removeNotification = (id) => {
    setNotifications(prev => {
      const notification = prev.find(n => n.id === id);
      if (notification && !notification.read) {
        setUnreadCount(count => Math.max(0, count - 1));
      }
      return prev.filter(n => n.id !== id);
    });
  };

  const markAsRead = (id) => {
    setNotifications(prev => prev.map(n => {
      if (n.id === id && !n.read) {
        setUnreadCount(count => Math.max(0, count - 1));
        return { ...n, read: true };
      }
      return n;
    }));
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  const clearAll = () => {
    setNotifications([]);
    setUnreadCount(0);
  };

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      addNotification,
      removeNotification,
      markAsRead,
      markAllAsRead,
      clearAll
    }}>
      {children}
    </NotificationContext.Provider>
  );
};

// Individual Notification Component
export const NotificationItem = ({ notification, onClose, onMarkRead }) => {
  const getNotificationIcon = (type) => {
    switch (type) {
      case 'alert': return '🚨';
      case 'warning': return '⚠️';
      case 'success': return '✅';
      case 'info': return 'ℹ️';
      case 'error': return '❌';
      default: return '📢';
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case 'alert': return '#e74c3c';
      case 'warning': return '#f39c12';
      case 'success': return '#27ae60';
      case 'info': return '#3498db';
      case 'error': return '#c0392b';
      default: return '#667eea';
    }
  };

  return (
    <div 
      style={{
        padding: '1rem',
        margin: '0.5rem 0',
        backgroundColor: notification.read ? '#f8f9fa' : '#fff',
        border: `1px solid ${notification.read ? '#e9ecef' : getNotificationColor(notification.type)}`,
        borderLeft: `4px solid ${getNotificationColor(notification.type)}`,
        borderRadius: '6px',
        boxShadow: notification.read ? 'none' : '0 2px 4px rgba(0,0,0,0.1)',
        cursor: 'pointer',
        transition: 'all 0.3s ease'
      }}
      onClick={() => !notification.read && onMarkRead(notification.id)}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span style={{ marginRight: '0.5rem', fontSize: '1.2rem' }}>
              {getNotificationIcon(notification.type)}
            </span>
            <span style={{ 
              fontWeight: notification.read ? 'normal' : 'bold',
              color: notification.read ? '#666' : '#333'
            }}>
              {notification.title}
            </span>
            {notification.severity && (
              <span style={{
                marginLeft: '0.5rem',
                padding: '0.1rem 0.4rem',
                backgroundColor: getNotificationColor(notification.type),
                color: 'white',
                fontSize: '0.7rem',
                borderRadius: '3px',
                textTransform: 'uppercase'
              }}>
                {notification.severity}
              </span>
            )}
          </div>
          
          <div style={{ 
            color: notification.read ? '#888' : '#555',
            fontSize: '0.9rem',
            marginBottom: '0.5rem'
          }}>
            {notification.message}
          </div>
          
          {notification.details && (
            <div style={{
              fontSize: '0.8rem',
              color: '#666',
              backgroundColor: '#f8f9fa',
              padding: '0.5rem',
              borderRadius: '4px',
              marginBottom: '0.5rem',
              fontFamily: 'monospace'
            }}>
              {JSON.stringify(notification.details, null, 2)}
            </div>
          )}
          
          <div style={{ 
            fontSize: '0.7rem', 
            color: '#999',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <span>
              {formatDistanceToNow(notification.timestamp, { addSuffix: true })}
            </span>
            {!notification.read && (
              <span style={{ 
                color: getNotificationColor(notification.type),
                fontWeight: 'bold'
              }}>
                • UNREAD
              </span>
            )}
          </div>
        </div>
        
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose(notification.id);
          }}
          style={{
            background: 'none',
            border: 'none',
            fontSize: '1.2rem',
            cursor: 'pointer',
            color: '#999',
            marginLeft: '1rem'
          }}
          title="Dismiss notification"
        >
          ×
        </button>
      </div>
    </div>
  );
};

// Notification Bell/Dropdown
export const NotificationBell = () => {
  const { notifications, unreadCount, markAsRead, removeNotification, markAllAsRead, clearAll } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          background: 'none',
          border: 'none',
          fontSize: '1.5rem',
          cursor: 'pointer',
          position: 'relative',
          padding: '0.5rem',
          borderRadius: '50%',
          transition: 'background-color 0.3s ease'
        }}
        onMouseEnter={(e) => e.target.style.backgroundColor = '#f0f0f0'}
        onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
        title={`${unreadCount} unread notifications`}
      >
        🔔
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute',
            top: '0',
            right: '0',
            backgroundColor: '#e74c3c',
            color: 'white',
            borderRadius: '50%',
            width: '20px',
            height: '20px',
            fontSize: '0.7rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 'bold'
          }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div style={{
          position: 'absolute',
          top: '100%',
          right: '0',
          backgroundColor: 'white',
          border: '1px solid #ddd',
          borderRadius: '6px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          width: '400px',
          maxHeight: '500px',
          overflowY: 'auto',
          zIndex: 1000
        }}>
          <div style={{
            padding: '1rem',
            borderBottom: '1px solid #eee',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#f8f9fa'
          }}>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>
              Notifications ({notifications.length})
            </h3>
            <div>
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#667eea',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    marginRight: '0.5rem'
                  }}
                >
                  Mark all read
                </button>
              )}
              <button
                onClick={clearAll}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#e74c3c',
                  cursor: 'pointer',
                  fontSize: '0.8rem'
                }}
              >
                Clear all
              </button>
            </div>
          </div>

          <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{ 
                padding: '2rem', 
                textAlign: 'center', 
                color: '#999',
                fontStyle: 'italic'
              }}>
                No notifications
              </div>
            ) : (
              notifications.map(notification => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onClose={removeNotification}
                  onMarkRead={markAsRead}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* Click outside to close */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 999
          }}
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

// Toast Notification (for temporary alerts)
export const ToastNotification = ({ notification, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(notification.id);
    }, 5000);

    return () => clearTimeout(timer);
  }, [notification.id, onClose]);

  const getNotificationColor = (type) => {
    switch (type) {
      case 'alert': return '#e74c3c';
      case 'warning': return '#f39c12';
      case 'success': return '#27ae60';
      case 'info': return '#3498db';
      case 'error': return '#c0392b';
      default: return '#667eea';
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: '20px',
      right: '20px',
      backgroundColor: 'white',
      border: `1px solid ${getNotificationColor(notification.type)}`,
      borderLeft: `4px solid ${getNotificationColor(notification.type)}`,
      borderRadius: '6px',
      padding: '1rem',
      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
      zIndex: 2000,
      minWidth: '300px',
      maxWidth: '500px'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontWeight: 'bold', marginBottom: '0.5rem' }}>
            {notification.title}
          </div>
          <div style={{ fontSize: '0.9rem', color: '#555' }}>
            {notification.message}
          </div>
        </div>
        <button
          onClick={() => onClose(notification.id)}
          style={{
            background: 'none',
            border: 'none',
            fontSize: '1.2rem',
            cursor: 'pointer',
            color: '#999',
            marginLeft: '1rem'
          }}
        >
          ×
        </button>
      </div>
    </div>
  );
};

export default {
  NotificationProvider,
  NotificationBell,
  ToastNotification,
  useNotifications
};