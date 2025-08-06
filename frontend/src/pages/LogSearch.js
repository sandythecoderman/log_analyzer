import React, { useState, useEffect } from 'react';
import { logAnalyzerAPI } from '../services/api';
import { formatDistanceToNow } from 'date-fns';
import { ExportToolbar } from '../components/ExportTools';

function LogSearch() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sources, setSources] = useState([]);
  const [levels, setLevels] = useState([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 50;

  const [searchQuery, setSearchQuery] = useState({
    query: '',
    level: '',
    source: '',
    start_time: '',
    end_time: '',
    size: pageSize,
    from: 0,
    logical_operator: 'AND',
    field_filters: {}
  });
  const [savedQueries, setSavedQueries] = useState([]);
  const [showSaveQuery, setShowSaveQuery] = useState(false);

  useEffect(() => {
    loadMetadata();
    loadSavedQueries();
    searchLogs();
  }, []);

  const loadMetadata = async () => {
    try {
      const [sourcesRes, levelsRes] = await Promise.all([
        logAnalyzerAPI.getLogSources(),
        logAnalyzerAPI.getLogLevels()
      ]);
      setSources(sourcesRes.data.sources || []);
      setLevels(levelsRes.data.levels || []);
    } catch (err) {
      console.error('Error loading metadata:', err);
    }
  };

  const loadSavedQueries = async () => {
    try {
      const response = await logAnalyzerAPI.get('/api/v1/queries');
      setSavedQueries(response.data || []);
    } catch (err) {
      console.error('Error loading saved queries:', err);
    }
  };

  const saveQuery = async (name, description) => {
    try {
      const response = await logAnalyzerAPI.post('/api/v1/queries', {
        name,
        description,
        query_data: searchQuery,
        is_public: false
      });
      
      setSavedQueries(prev => [...prev, response.data]);
      setShowSaveQuery(false);
      alert('Query saved successfully!');
    } catch (err) {
      console.error('Error saving query:', err);
      alert('Failed to save query');
    }
  };

  const loadSavedQuery = (query) => {
    setSearchQuery(query.query_data);
    setCurrentPage(1);
    setTimeout(() => searchLogs(1), 0);
  };

  const searchLogs = async (page = 1) => {
    try {
      setLoading(true);
      setError(null);
      
      const query = {
        ...searchQuery,
        from: (page - 1) * pageSize,
        size: pageSize
      };

      // Convert datetime-local to ISO string
      if (query.start_time) {
        query.start_time = new Date(query.start_time).toISOString();
      }
      if (query.end_time) {
        query.end_time = new Date(query.end_time).toISOString();
      }

      const response = await logAnalyzerAPI.searchLogs(query);
      setLogs(response.data.logs || []);
      setTotalLogs(response.data.total || 0);
      setCurrentPage(page);
    } catch (err) {
      console.error('Error searching logs:', err);
      setError('Failed to search logs. Please try again.');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    searchLogs(1);
  };

  const handleInputChange = (field, value) => {
    setSearchQuery(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const clearFilters = () => {
    setSearchQuery({
      query: '',
      level: '',
      source: '',
      start_time: '',
      end_time: '',
      size: pageSize,
      from: 0
    });
    setCurrentPage(1);
    setTimeout(() => searchLogs(1), 0);
  };

  const totalPages = Math.ceil(totalLogs / pageSize);

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pages = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(
        <button
          key={i}
          className={`${i === currentPage ? 'active' : ''}`}
          onClick={() => searchLogs(i)}
          disabled={loading}
        >
          {i}
        </button>
      );
    }

    return (
      <div className="pagination">
        <button 
          onClick={() => searchLogs(currentPage - 1)} 
          disabled={currentPage === 1 || loading}
        >
          Previous
        </button>
        {pages}
        <button 
          onClick={() => searchLogs(currentPage + 1)} 
          disabled={currentPage === totalPages || loading}
        >
          Next
        </button>
      </div>
    );
  };

  return (
    <div className="log-search">
      {/* Export Toolbar */}
      <ExportToolbar
        searchResults={logs}
        filename="log-search-results"
        showDashboard={false}
      />

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2>🔍 Advanced Log Search</h2>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowSaveQuery(true)}
              disabled={!searchQuery.query && !searchQuery.level && !searchQuery.source}
            >
              💾 Save Query
            </button>
            {savedQueries.length > 0 && (
              <select
                className="form-control"
                style={{ width: 'auto', minWidth: '200px' }}
                onChange={(e) => {
                  if (e.target.value) {
                    const query = savedQueries.find(q => q.id === e.target.value);
                    if (query) loadSavedQuery(query);
                  }
                }}
                value=""
              >
                <option value="">📋 Load Saved Query...</option>
                {savedQueries.map(query => (
                  <option key={query.id} value={query.id}>
                    {query.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
        
        <form onSubmit={handleSearch} className="search-form">
          <div className="form-group">
            <label>Search Query</label>
            <input
              type="text"
              className="form-control"
              placeholder="Search in log messages, details, host, service..."
              value={searchQuery.query}
              onChange={(e) => handleInputChange('query', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Logical Operator</label>
            <select
              className="form-control"
              value={searchQuery.logical_operator}
              onChange={(e) => handleInputChange('logical_operator', e.target.value)}
            >
              <option value="AND">AND (must match all)</option>
              <option value="OR">OR (match any)</option>
              <option value="NOT">NOT (exclude matches)</option>
            </select>
          </div>
          
          <div className="form-group">
            <label>Log Level</label>
            <select
              className="form-control"
              value={searchQuery.level}
              onChange={(e) => handleInputChange('level', e.target.value)}
            >
              <option value="">All Levels</option>
              {levels.map(level => (
                <option key={level.name} value={level.name}>
                  {level.name} ({level.count.toLocaleString()})
                </option>
              ))}
            </select>
          </div>
          
          <div className="form-group">
            <label>Source</label>
            <select
              className="form-control"
              value={searchQuery.source}
              onChange={(e) => handleInputChange('source', e.target.value)}
            >
              <option value="">All Sources</option>
              {sources.map(source => (
                <option key={source.name} value={source.name}>
                  {source.name} ({source.count.toLocaleString()})
                </option>
              ))}
            </select>
          </div>
          
          <div className="form-group">
            <label>Start Time</label>
            <input
              type="datetime-local"
              className="form-control"
              value={searchQuery.start_time}
              onChange={(e) => handleInputChange('start_time', e.target.value)}
            />
          </div>
          
          <div className="form-group">
            <label>End Time</label>
            <input
              type="datetime-local"
              className="form-control"
              value={searchQuery.end_time}
              onChange={(e) => handleInputChange('end_time', e.target.value)}
            />
          </div>
          
          <div className="form-group" style={{ display: 'flex', gap: '1rem', alignItems: 'end' }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '🔄 Searching...' : '🔍 Search'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              🗑️ Clear Filters
            </button>
          </div>
        </form>
      </div>

      {/* Save Query Modal */}
      {showSaveQuery && (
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
            width: '400px'
          }}>
            <h3>💾 Save Query</h3>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target);
              saveQuery(formData.get('name'), formData.get('description'));
            }}>
              <div className="form-group">
                <label>Query Name</label>
                <input
                  type="text"
                  name="name"
                  className="form-control"
                  placeholder="Enter query name..."
                  required
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  name="description"
                  className="form-control"
                  rows="3"
                  placeholder="Describe this query..."
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowSaveQuery(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3>Search Results</h3>
          <span style={{ color: '#666' }}>
            {totalLogs.toLocaleString()} total logs found
          </span>
        </div>

        {error && (
          <div className="error">
            <p>{error}</p>
          </div>
        )}

        {loading ? (
          <div className="loading">
            <p>Searching logs...</p>
          </div>
        ) : logs.length > 0 ? (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table className="log-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Level</th>
                    <th>Source</th>
                    <th>Message</th>
                    <th>Host</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, index) => (
                    <tr key={index}>
                      <td style={{ minWidth: '120px' }}>
                        <div style={{ fontSize: '0.85rem' }}>
                          {new Date(log.timestamp).toLocaleString()}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#666' }}>
                          {formatDistanceToNow(new Date(log.timestamp), { addSuffix: true })}
                        </div>
                      </td>
                      <td>
                        <span className={`log-level ${log.level.toLowerCase()}`}>
                          {log.level}
                        </span>
                      </td>
                      <td style={{ fontWeight: '500' }}>{log.source}</td>
                      <td>
                        <div className="log-message" title={log.message}>
                          {log.message}
                        </div>
                      </td>
                      <td style={{ color: '#666' }}>{log.host || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            {renderPagination()}
          </>
        ) : (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#666' }}>
            <p>No logs found matching your search criteria.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default LogSearch;