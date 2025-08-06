import React, { useState } from 'react';
import { logAnalyzerAPI } from '../services/api';

function Login({ onLogin }) {
  const [formData, setFormData] = useState({
    username: '',
    password: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const response = await logAnalyzerAPI.post('/api/v1/auth/login', formData);
      const { access_token, user } = response.data;
      
      onLogin(user, access_token);
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.detail || 'Login failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = (role) => {
    const demoCredentials = {
      admin: { username: 'admin', password: 'Admin123!' },
      analyst: { username: 'analyst', password: 'Analyst123!' },
      viewer: { username: 'viewer', password: 'Viewer123!' }
    };

    setFormData(demoCredentials[role]);
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
    }}>
      <div style={{
        backgroundColor: 'white',
        padding: '3rem',
        borderRadius: '12px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
        width: '100%',
        maxWidth: '400px'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 style={{ 
            color: '#333', 
            marginBottom: '0.5rem',
            fontSize: '2rem',
            fontWeight: '600'
          }}>
            Log Analyzer
          </h1>
          <p style={{ color: '#666', fontSize: '0.9rem' }}>
            Comprehensive log management platform
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              name="username"
              className="form-control"
              placeholder="Enter your username"
              value={formData.username}
              onChange={handleInputChange}
              required
              autoComplete="username"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              className="form-control"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleInputChange}
              required
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="error" style={{ marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isLoading}
            style={{ 
              width: '100%', 
              padding: '0.75rem',
              fontSize: '1rem',
              marginBottom: '1.5rem'
            }}
          >
            {isLoading ? '🔄 Signing in...' : '🔐 Sign In'}
          </button>
        </form>

        <div style={{ 
          borderTop: '1px solid #eee', 
          paddingTop: '1.5rem',
          textAlign: 'center' 
        }}>
          <p style={{ 
            color: '#666', 
            fontSize: '0.85rem', 
            marginBottom: '1rem' 
          }}>
            Demo Accounts:
          </p>
          
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            gap: '0.5rem' 
          }}>
            <button
              type="button"
              onClick={() => handleDemoLogin('admin')}
              className="btn btn-secondary"
              style={{ 
                width: '100%', 
                fontSize: '0.85rem',
                padding: '0.5rem'
              }}
            >
              👨‍💼 Administrator (admin/Admin123!)
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin('analyst')}
              className="btn btn-secondary"
              style={{ 
                width: '100%', 
                fontSize: '0.85rem',
                padding: '0.5rem'
              }}
            >
              🔍 Analyst (analyst/Analyst123!)
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin('viewer')}
              className="btn btn-secondary"
              style={{ 
                width: '100%', 
                fontSize: '0.85rem',
                padding: '0.5rem'
              }}
            >
              👁️ Viewer (viewer/Viewer123!)
            </button>
          </div>
        </div>

        <div style={{ 
          marginTop: '2rem', 
          textAlign: 'center',
          fontSize: '0.8rem',
          color: '#999'
        }}>
          <p>Built with React & FastAPI</p>
          <p>Secure, Scalable, Real-time</p>
        </div>
      </div>
    </div>
  );
}

export default Login;