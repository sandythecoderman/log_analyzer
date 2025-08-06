import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log(`Making ${config.method?.toUpperCase()} request to ${config.url}`);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export const logAnalyzerAPI = {
  // Health check
  checkHealth: () => api.get('/health'),

  // Log ingestion
  ingestLog: (logEntry) => api.post('/api/v1/logs', logEntry),
  ingestLogsBatch: (logEntries) => api.post('/api/v1/logs/batch', logEntries),

  // Log search and retrieval
  searchLogs: (query) => api.post('/api/v1/logs/search', query),
  getLogSources: () => api.get('/api/v1/logs/sources'),
  getLogLevels: () => api.get('/api/v1/logs/levels'),

  // Dashboard
  getDashboardStats: () => api.get('/api/v1/dashboard/stats'),
};

export default api;