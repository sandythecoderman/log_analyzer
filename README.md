# Log Analyzer MVP

A comprehensive log management and analysis platform built with FastAPI, React, Elasticsearch, and Kibana. This MVP provides real-time log ingestion, advanced searching, and visualization capabilities.

## 🚀 Features

- **Real-time Log Ingestion**: REST API endpoints for single and batch log ingestion
- **Advanced Search**: Full-text search with filtering by level, source, time range
- **Interactive Dashboard**: Real-time statistics, trends, and recent error monitoring
- **Data Visualization**: Built-in charts and integration with Kibana
- **Scalable Architecture**: Dockerized microservices with Elasticsearch backend
- **Modern UI**: Responsive React frontend with Montserrat font styling
- **API Documentation**: Auto-generated OpenAPI/Swagger documentation

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Frontend │    │  FastAPI Backend│    │  Elasticsearch  │
│   (Port 3000)   │◄──►│   (Port 8000)   │◄──►│   (Port 9200)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │     Kibana      │
                       │   (Port 5601)   │
                       └─────────────────┘
```

## 🛠️ Technology Stack

### Backend
- **FastAPI**: Modern Python web framework with automatic API documentation
- **Elasticsearch**: Distributed search and analytics engine
- **Uvicorn**: ASGI server for high-performance Python applications

### Frontend
- **React 18**: Modern JavaScript library for building user interfaces
- **Axios**: HTTP client for API communication
- **React Router**: Client-side routing
- **Montserrat Font**: Clean, modern typography
- **Responsive CSS**: Mobile-first design approach

### Infrastructure
- **Docker Compose**: Multi-container application orchestration
- **Nginx**: Production-ready web server and reverse proxy
- **Kibana**: Advanced data visualization and exploration

## 📋 Prerequisites

- Docker and Docker Compose
- 4GB+ available RAM
- Ports 3000, 5601, 8000, 9200 available

## 🚀 Quick Start

1. **Clone and navigate to the project**:
   ```bash
   cd log-analyzer-mvp
   ```

2. **Build and start all services**:
   ```bash
   docker-compose up --build -d
   ```

3. **Wait for services to initialize** (1-2 minutes):
   ```bash
   docker-compose logs -f
   ```

4. **Access the applications**:
   - **Frontend**: http://localhost:3000
   - **Backend API**: http://localhost:8000/docs
   - **Kibana**: http://localhost:5601
   - **Elasticsearch**: http://localhost:9200

## 🎯 Usage

### Dashboard
- View real-time log statistics and trends
- Monitor error counts and recent issues
- Analyze log sources and volume patterns

### Log Search
- Full-text search across all log messages
- Filter by log level (DEBUG, INFO, WARNING, ERROR, CRITICAL)
- Filter by source application or service
- Time-range filtering with datetime pickers
- Paginated results with responsive table

### Log Ingestion
- **Single Entry**: Web form for manual log submission
- **Batch Import**: JSON array or newline-delimited JSON
- **REST API**: Programmatic log submission

### API Endpoints

#### Health Check
```bash
GET /health
```

#### Single Log Ingestion
```bash
POST /api/v1/logs
Content-Type: application/json

{
  "message": "User authentication successful",
  "level": "INFO",
  "source": "auth-service",
  "host": "web-01",
  "service": "authentication",
  "details": {
    "user_id": "12345",
    "ip_address": "192.168.1.100"
  }
}
```

#### Batch Log Ingestion
```bash
POST /api/v1/logs/batch
Content-Type: application/json

[
  {
    "message": "Database connection established",
    "level": "INFO",
    "source": "database"
  },
  {
    "message": "Failed to process payment",
    "level": "ERROR",
    "source": "payment-service",
    "details": {
      "error_code": "PAYMENT_DECLINED",
      "transaction_id": "txn_123456"
    }
  }
]
```

#### Log Search
```bash
POST /api/v1/logs/search
Content-Type: application/json

{
  "query": "authentication",
  "level": "ERROR",
  "source": "auth-service",
  "start_time": "2024-01-01T00:00:00Z",
  "end_time": "2024-01-02T00:00:00Z",
  "size": 50,
  "from": 0
}
```

## 🔧 Configuration

### Environment Variables

Create `.env` file in the project root:

```env
# API Configuration
REACT_APP_API_URL=http://localhost:8000

# Elasticsearch Configuration
ELASTICSEARCH_HOSTS=http://elasticsearch:9200
ES_JAVA_OPTS=-Xms512m -Xmx512m

# Kibana Configuration
ELASTICSEARCH_HOSTS=http://elasticsearch:9200
```

### Log Levels
- **DEBUG**: Detailed diagnostic information
- **INFO**: General operational messages
- **WARNING**: Warning messages for potential issues
- **ERROR**: Error conditions that don't halt operation
- **CRITICAL**: Serious errors that may cause system instability

## 📊 Kibana Setup

1. Access Kibana at http://localhost:5601
2. Go to **Management** → **Stack Management** → **Index Patterns**
3. Create index pattern: `logs-analyzer*`
4. Select `@timestamp` as the time field
5. Explore data in **Discover** and create visualizations in **Dashboard**

## 🔍 Monitoring

### Health Checks
- Backend: http://localhost:8000/health
- Frontend: http://localhost:3000 (should load the React app)
- Elasticsearch: http://localhost:9200/_cluster/health
- Kibana: http://localhost:5601/api/status

### Logs
```bash
# View all service logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f elasticsearch
docker-compose logs -f kibana
```

## 🛡️ Security Features

- Non-root container users
- CORS configuration for API access
- Input validation and sanitization
- Health check endpoints for monitoring
- Nginx security headers

## 🐛 Troubleshooting

### Common Issues

**Elasticsearch fails to start**:
```bash
# Increase virtual memory
sudo sysctl -w vm.max_map_count=262144
```

**Services not accessible**:
```bash
# Check if ports are available
netstat -tulpn | grep :3000
netstat -tulpn | grep :8000
netstat -tulpn | grep :5601
netstat -tulpn | grep :9200
```

**Out of memory errors**:
```bash
# Reduce Elasticsearch heap size in docker-compose.yml
ES_JAVA_OPTS=-Xms256m -Xmx256m
```

### Reset Everything
```bash
# Stop and remove all containers, networks, and volumes
docker-compose down -v
docker system prune -f

# Rebuild and restart
docker-compose up --build -d
```

## 📈 Performance

- **Log Ingestion**: ~1000 logs/second (single instance)
- **Search Performance**: Sub-second response for typical queries
- **Storage**: Efficient Elasticsearch indexing with date-based indices
- **Frontend**: Optimized React build with code splitting

## 🔮 Future Enhancements

- [ ] Alert management and notifications
- [ ] Log retention policies and archiving
- [ ] Advanced analytics and ML-based anomaly detection
- [ ] Multi-tenant support
- [ ] Authentication and authorization
- [ ] Custom dashboard creation
- [ ] Export capabilities (PDF, CSV)
- [ ] Real-time streaming with WebSockets

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙋‍♂️ Support

For questions or issues:
1. Check the troubleshooting section
2. Review Docker Compose logs
3. Create an issue in the repository

---

**Built with ❤️ using modern web technologies**