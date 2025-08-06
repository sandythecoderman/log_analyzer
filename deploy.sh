#!/bin/bash

# Log Analyzer MVP - Docker Deployment Script
# This script handles Docker deployment with automatic problem detection and fixes

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="log-analyzer-mvp"
LOG_FILE="deployment.log"
MAX_RETRIES=3
WAIT_TIME=30

# Function to log messages
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

log_success() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] SUCCESS:${NC} $1" | tee -a "$LOG_FILE"
}

log_error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1" | tee -a "$LOG_FILE"
}

log_warning() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING:${NC} $1" | tee -a "$LOG_FILE"
}

# Function to check if Docker is running
check_docker() {
    log "Checking Docker status..."
    if ! docker info >/dev/null 2>&1; then
        log_error "Docker is not running. Please start Docker and try again."
        exit 1
    fi
    log_success "Docker is running"
}

# Function to check available ports
check_ports() {
    log "Checking if required ports are available..."
    local ports=(8000 3000 9200 5601)
    local occupied_ports=()
    
    for port in "${ports[@]}"; do
        if netstat -tuln | grep -q ":$port "; then
            occupied_ports+=($port)
        fi
    done
    
    if [ ${#occupied_ports[@]} -gt 0 ]; then
        log_warning "The following ports are already in use: ${occupied_ports[*]}"
        log "Stopping existing containers that might be using these ports..."
        docker-compose down 2>/dev/null || true
        sleep 5
    else
        log_success "All required ports are available"
    fi
}

# Function to clean up Docker resources
cleanup_docker() {
    log "Cleaning up Docker resources..."
    
    # Stop and remove containers
    docker-compose down --remove-orphans 2>/dev/null || true
    
    # Remove dangling images
    docker image prune -f 2>/dev/null || true
    
    # Remove unused networks
    docker network prune -f 2>/dev/null || true
    
    log_success "Docker cleanup completed"
}

# Function to fix common Docker issues
fix_docker_issues() {
    local error_output="$1"
    
    log "Analyzing error and applying fixes..."
    
    # Fix 1: Memory issues with Elasticsearch
    if echo "$error_output" | grep -q "memory\|heap\|OutOfMemoryError"; then
        log "Detected memory issue. Adjusting Elasticsearch memory settings..."
        export ES_JAVA_OPTS="-Xms256m -Xmx256m"
    fi
    
    # Fix 2: Port conflicts
    if echo "$error_output" | grep -q "port.*already in use\|bind.*address already in use"; then
        log "Detected port conflict. Stopping conflicting services..."
        docker-compose down --remove-orphans
        sleep 10
    fi
    
    # Fix 3: Permission issues
    if echo "$error_output" | grep -q "permission denied\|EACCES"; then
        log "Detected permission issue. Fixing file permissions..."
        sudo chown -R $USER:$USER .
        chmod -R 755 .
    fi
    
    # Fix 4: Network issues
    if echo "$error_output" | grep -q "network.*not found\|connection refused"; then
        log "Detected network issue. Recreating Docker networks..."
        docker network prune -f
        docker-compose down --remove-orphans
    fi
    
    # Fix 5: Build cache issues
    if echo "$error_output" | grep -q "build.*failed\|npm.*error"; then
        log "Detected build issue. Clearing build cache..."
        docker builder prune -f
        docker-compose build --no-cache
    fi
}

# Function to wait for service health
wait_for_service() {
    local service_name="$1"
    local max_attempts=30
    local attempt=1
    
    log "Waiting for $service_name to be healthy..."
    
    while [ $attempt -le $max_attempts ]; do
        if docker-compose ps "$service_name" | grep -q "healthy"; then
            log_success "$service_name is healthy"
            return 0
        fi
        
        log "Attempt $attempt/$max_attempts: $service_name not ready yet..."
        sleep 10
        ((attempt++))
    done
    
    log_error "$service_name failed to become healthy after $max_attempts attempts"
    return 1
}

# Function to test service endpoints
test_endpoints() {
    log "Testing service endpoints..."
    
    # Test backend health
    if curl -f http://localhost:8000/health >/dev/null 2>&1; then
        log_success "Backend health check passed"
    else
        log_error "Backend health check failed"
        return 1
    fi
    
    # Test Elasticsearch
    if curl -f http://localhost:9200/_cluster/health >/dev/null 2>&1; then
        log_success "Elasticsearch health check passed"
    else
        log_error "Elasticsearch health check failed"
        return 1
    fi
    
    # Test Kibana
    if curl -f http://localhost:5601/api/status >/dev/null 2>&1; then
        log_success "Kibana health check passed"
    else
        log_error "Kibana health check failed"
        return 1
    fi
    
    # Test frontend
    if curl -f http://localhost:3000 >/dev/null 2>&1; then
        log_success "Frontend health check passed"
    else
        log_error "Frontend health check failed"
        return 1
    fi
    
    return 0
}

# Function to collect system information
collect_system_info() {
    log "Collecting system information..."
    
    echo "=== SYSTEM INFORMATION ===" >> "$LOG_FILE"
    echo "Date: $(date)" >> "$LOG_FILE"
    echo "OS: $(uname -a)" >> "$LOG_FILE"
    echo "Docker version: $(docker --version)" >> "$LOG_FILE"
    echo "Docker Compose version: $(docker-compose --version)" >> "$LOG_FILE"
    echo "Available memory: $(free -h | grep Mem | awk '{print $2}')" >> "$LOG_FILE"
    echo "Available disk space: $(df -h . | tail -1 | awk '{print $4}')" >> "$LOG_FILE"
    echo "=========================" >> "$LOG_FILE"
}

# Function to collect Docker logs
collect_docker_logs() {
    log "Collecting Docker logs..."
    
    echo "=== DOCKER LOGS ===" >> "$LOG_FILE"
    docker-compose logs --tail=100 >> "$LOG_FILE" 2>&1 || true
    echo "==================" >> "$LOG_FILE"
}

# Main deployment function
deploy() {
    local retry_count=0
    
    while [ $retry_count -lt $MAX_RETRIES ]; do
        log "Starting deployment attempt $((retry_count + 1))/$MAX_RETRIES"
        
        # Clean up before each attempt
        cleanup_docker
        
        # Build and start services
        log "Building and starting services..."
        if docker-compose up --build -d; then
            log_success "Services started successfully"
            
            # Wait for services to be healthy
            log "Waiting for services to become healthy..."
            sleep $WAIT_TIME
            
            # Check service health
            if wait_for_service elasticsearch && \
               wait_for_service kibana && \
               wait_for_service backend && \
               wait_for_service frontend; then
                
                log_success "All services are healthy"
                
                # Test endpoints
                if test_endpoints; then
                    log_success "All endpoint tests passed"
                    log_success "Deployment completed successfully!"
                    
                    echo ""
                    echo -e "${GREEN}🎉 Log Analyzer MVP is now running!${NC}"
                    echo ""
                    echo -e "${BLUE}Access URLs:${NC}"
                    echo -e "  Frontend: ${GREEN}http://localhost:3000${NC}"
                    echo -e "  Backend API: ${GREEN}http://localhost:8000${NC}"
                    echo -e "  API Documentation: ${GREEN}http://localhost:8000/docs${NC}"
                    echo -e "  Kibana: ${GREEN}http://localhost:5601${NC}"
                    echo -e "  Elasticsearch: ${GREEN}http://localhost:9200${NC}"
                    echo ""
                    echo -e "${BLUE}Default credentials:${NC}"
                    echo -e "  Username: ${GREEN}admin${NC}"
                    echo -e "  Password: ${GREEN}admin123${NC}"
                    echo ""
                    
                    return 0
                else
                    log_error "Endpoint tests failed"
                fi
            else
                log_error "Service health checks failed"
            fi
        else
            log_error "Failed to start services"
        fi
        
        # Collect error information
        collect_docker_logs
        
        # Apply fixes based on error analysis
        local error_output=$(docker-compose logs --tail=50 2>&1 || true)
        fix_docker_issues "$error_output"
        
        ((retry_count++))
        
        if [ $retry_count -lt $MAX_RETRIES ]; then
            log "Retrying deployment in 10 seconds..."
            sleep 10
        fi
    done
    
    log_error "Deployment failed after $MAX_RETRIES attempts"
    log "Please check the logs in $LOG_FILE for more details"
    return 1
}

# Main execution
main() {
    echo -e "${BLUE}================================${NC}"
    echo -e "${BLUE}  Log Analyzer MVP Deployment${NC}"
    echo -e "${BLUE}================================${NC}"
    echo ""
    
    # Initialize log file
    > "$LOG_FILE"
    
    # Collect system information
    collect_system_info
    
    # Check prerequisites
    check_docker
    check_ports
    
    # Run deployment
    if deploy; then
        exit 0
    else
        exit 1
    fi
}

# Handle script arguments
case "${1:-}" in
    "clean")
        log "Cleaning up Docker resources..."
        cleanup_docker
        log_success "Cleanup completed"
        ;;
    "logs")
        log "Showing recent logs..."
        docker-compose logs --tail=100
        ;;
    "status")
        log "Checking service status..."
        docker-compose ps
        ;;
    "restart")
        log "Restarting services..."
        docker-compose restart
        log_success "Services restarted"
        ;;
    "stop")
        log "Stopping services..."
        docker-compose down
        log_success "Services stopped"
        ;;
    *)
        main
        ;;
esac 