import { useEffect, useRef } from 'react';
import { useNotifications } from '../components/NotificationSystem';

class WebSocketService {
  constructor() {
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.listeners = {
      alert: [],
      notification: [],
      log_update: [],
      system: []
    };
  }

  connect(channel = 'general') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = process.env.REACT_APP_WS_URL || `${protocol}//${window.location.host}`;
    const wsUrl = `${host}/ws/${channel}`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('WebSocket connected to channel:', channel);
        this.reconnectAttempts = 0;
        
        // Send ping to keep connection alive
        this.startHeartbeat();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleMessage(data);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      this.ws.onclose = (event) => {
        console.log('WebSocket disconnected:', event.code, event.reason);
        this.stopHeartbeat();
        this.attemptReconnect(channel);
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
      this.attemptReconnect(channel);
    }
  }

  handleMessage(data) {
    const { type, data: payload } = data;

    // Trigger all listeners for this message type
    if (this.listeners[type]) {
      this.listeners[type].forEach(callback => {
        try {
          callback(payload);
        } catch (error) {
          console.error('Error in WebSocket listener:', error);
        }
      });
    }

    // Handle different message types
    switch (type) {
      case 'alert':
        console.log('Alert received:', payload);
        break;
      case 'notification':
        console.log('Notification received:', payload);
        break;
      case 'log_update':
        console.log('Log update received:', payload);
        break;
      case 'system':
        console.log('System message received:', payload);
        break;
      default:
        console.log('Unknown message type:', type, payload);
    }
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send('ping');
      }
    }, 30000); // Send ping every 30 seconds
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  attemptReconnect(channel) {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1); // Exponential backoff
      
      console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      
      setTimeout(() => {
        this.connect(channel);
      }, delay);
    } else {
      console.error('Max reconnection attempts reached. Please refresh the page.');
    }
  }

  addListener(type, callback) {
    if (!this.listeners[type]) {
      this.listeners[type] = [];
    }
    this.listeners[type].push(callback);

    // Return unsubscribe function
    return () => {
      this.removeListener(type, callback);
    };
  }

  removeListener(type, callback) {
    if (this.listeners[type]) {
      this.listeners[type] = this.listeners[type].filter(cb => cb !== callback);
    }
  }

  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(typeof message === 'string' ? message : JSON.stringify(message));
    } else {
      console.warn('WebSocket is not connected');
    }
  }

  disconnect() {
    this.stopHeartbeat();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  getConnectionStatus() {
    if (!this.ws) return 'disconnected';
    
    switch (this.ws.readyState) {
      case WebSocket.CONNECTING: return 'connecting';
      case WebSocket.OPEN: return 'connected';
      case WebSocket.CLOSING: return 'closing';
      case WebSocket.CLOSED: return 'disconnected';
      default: return 'unknown';
    }
  }
}

// Global WebSocket service instance
const wsService = new WebSocketService();

// React hook for using WebSocket with notifications
export const useWebSocket = (channel = 'general') => {
  const { addNotification } = useNotifications();
  const wsRef = useRef(wsService);

  useEffect(() => {
    const ws = wsRef.current;
    
    // Connect to WebSocket
    ws.connect(channel);

    // Add listeners for different message types
    const unsubscribeAlert = ws.addListener('alert', (alertData) => {
      addNotification({
        type: 'alert',
        title: `🚨 Alert: ${alertData.rule_name}`,
        message: alertData.message,
        severity: alertData.severity,
        details: {
          value: alertData.value,
          threshold: alertData.threshold,
          timestamp: alertData.timestamp
        },
        persistent: true
      });
    });

    const unsubscribeNotification = ws.addListener('notification', (notificationData) => {
      addNotification({
        type: notificationData.type || 'info',
        title: notificationData.title,
        message: notificationData.message,
        details: notificationData.details
      });
    });

    const unsubscribeSystem = ws.addListener('system', (systemData) => {
      addNotification({
        type: 'info',
        title: systemData.title || 'System Notification',
        message: systemData.message,
        details: systemData
      });
    });

    // Cleanup on unmount
    return () => {
      unsubscribeAlert();
      unsubscribeNotification();
      unsubscribeSystem();
      ws.disconnect();
    };
  }, [channel, addNotification]);

  return {
    send: wsService.send.bind(wsService),
    addListener: wsService.addListener.bind(wsService),
    removeListener: wsService.removeListener.bind(wsService),
    getConnectionStatus: wsService.getConnectionStatus.bind(wsService)
  };
};

// Hook for custom WebSocket listeners
export const useWebSocketListener = (type, callback, dependencies = []) => {
  useEffect(() => {
    const unsubscribe = wsService.addListener(type, callback);
    return unsubscribe;
  }, dependencies);
};

export default wsService;