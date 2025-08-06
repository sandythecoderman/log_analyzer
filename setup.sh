#!/bin/bash

# Log Analyzer MVP Setup Script
# This script sets up and starts the complete log analyzer environment

set -e

echo "🚀 Log Analyzer MVP Setup"
echo "=========================="

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# Check if required ports are available
echo "📡 Checking port availability..."
for port in 3000 5601 8000 9200; do
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "❌ Port $port is already in use. Please free this port and try again."
        exit 1
    fi
done
echo "✅ All required ports (3000, 5601, 8000, 9200) are available"

# Create .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "✅ Created .env file. You can customize it if needed."
fi

# Increase virtual memory for Elasticsearch (Linux only)
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    echo "🔧 Configuring system settings for Elasticsearch..."
    current_vm_max_map_count=$(cat /proc/sys/vm/max_map_count)
    required_vm_max_map_count=262144
    
    if [ "$current_vm_max_map_count" -lt "$required_vm_max_map_count" ]; then
        echo "⚙️  Increasing vm.max_map_count for Elasticsearch..."
        sudo sysctl -w vm.max_map_count=$required_vm_max_map_count
        echo "vm.max_map_count=$required_vm_max_map_count" | sudo tee -a /etc/sysctl.conf > /dev/null
        echo "✅ Updated vm.max_map_count to $required_vm_max_map_count"
    else
        echo "✅ vm.max_map_count is already set correctly"
    fi
fi

# Build and start services
echo "🐳 Building and starting Docker containers..."
docker-compose down -v 2>/dev/null || true
docker-compose build --no-cache
docker-compose up -d

echo "⏳ Waiting for services to start..."

# Wait for Elasticsearch to be healthy
echo "🔍 Waiting for Elasticsearch..."
timeout=120
counter=0
while ! curl -f http://localhost:9200/_cluster/health?wait_for_status=yellow&timeout=5s >/dev/null 2>&1; do
    if [ $counter -eq $timeout ]; then
        echo "❌ Elasticsearch failed to start within $timeout seconds"
        docker-compose logs elasticsearch
        exit 1
    fi
    counter=$((counter + 1))
    sleep 1
done
echo "✅ Elasticsearch is ready"

# Wait for Backend API
echo "🔍 Waiting for Backend API..."
counter=0
while ! curl -f http://localhost:8000/health >/dev/null 2>&1; do
    if [ $counter -eq $timeout ]; then
        echo "❌ Backend API failed to start within $timeout seconds"
        docker-compose logs backend
        exit 1
    fi
    counter=$((counter + 1))
    sleep 1
done
echo "✅ Backend API is ready"

# Wait for Frontend
echo "🔍 Waiting for Frontend..."
counter=0
while ! curl -f http://localhost:3000 >/dev/null 2>&1; do
    if [ $counter -eq $timeout ]; then
        echo "❌ Frontend failed to start within $timeout seconds"
        docker-compose logs frontend
        exit 1
    fi
    counter=$((counter + 1))
    sleep 1
done
echo "✅ Frontend is ready"

# Wait for Kibana
echo "🔍 Waiting for Kibana..."
counter=0
while ! curl -f http://localhost:5601/api/status >/dev/null 2>&1; do
    if [ $counter -eq $timeout ]; then
        echo "⚠️  Kibana may take longer to start. You can check manually at http://localhost:5601"
        break
    fi
    counter=$((counter + 1))
    sleep 1
done

if curl -f http://localhost:5601/api/status >/dev/null 2>&1; then
    echo "✅ Kibana is ready"
fi

echo ""
echo "🎉 Log Analyzer MVP is ready!"
echo "=============================="
echo ""
echo "📱 Frontend Application: http://localhost:3000"
echo "🔧 Backend API Documentation: http://localhost:8000/docs"
echo "📊 Kibana Dashboard: http://localhost:5601"
echo "🔍 Elasticsearch: http://localhost:9200"
echo ""
echo "💡 Quick Start:"
echo "   1. Open http://localhost:3000 in your browser"
echo "   2. Go to 'Log Ingest' tab and submit sample logs"
echo "   3. Use 'Log Search' to find and filter logs"
echo "   4. Check 'Dashboard' for analytics and trends"
echo "   5. Visit Kibana for advanced visualizations"
echo ""
echo "🔧 Management Commands:"
echo "   View logs: docker-compose logs -f"
echo "   Stop services: docker-compose down"
echo "   Restart: docker-compose restart"
echo "   Clean reset: docker-compose down -v && docker-compose up -d"
echo ""
echo "📚 Documentation: See README.md for detailed usage instructions"
echo ""
echo "✨ Happy log analyzing!"