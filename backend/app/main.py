import os
import json
import time
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, Request, HTTPException, Query, Depends, status, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from elasticsearch import Elasticsearch
import logging
import asyncio

# Import our custom modules
from .auth import (
    User, UserCreate, UserLogin, Token, 
    create_user, authenticate_user, create_access_token,
    get_current_user, require_admin, require_admin_or_analyst, require_any_role,
    init_default_users, users_db
)
from .audit import log_user_action, audit_logger
from .audit import AUDIT_ACTIONS
from .alerts import alert_manager, AlertRule, AlertRuleCreate, Alert
from .websockets import manager, websocket_endpoint
from .security import SecurityManager, add_security_headers, sanitize_input, validate_input, SECURITY_HEADERS
from .log_parsers import LogParser, LogFormatDetector

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# --- Elasticsearch Connection ---
ES_HOST = os.getenv("ELASTICSEARCH_HOSTS", "http://localhost:9200")
try:
    es_client = Elasticsearch(hosts=[ES_HOST])
    # Test connection
    es_client.ping()
    logger.info("Connected to Elasticsearch")
except Exception as e:
    logger.warning(f"Elasticsearch not available: {e}")
    es_client = None

# --- FastAPI App ---
app = FastAPI(
    title="Log Analyzer API",
    description="A comprehensive log management and analysis system",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://frontend:80"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Pydantic Models ---
class LogEntry(BaseModel):
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    level: str = "INFO"
    source: str = "application"
    message: str
    details: Dict[str, Any] = {}
    host: Optional[str] = None
    service: Optional[str] = None

class LogQuery(BaseModel):
    query: Optional[str] = None
    level: Optional[str] = None
    source: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    size: int = 100
    from_: int = Field(0, alias="from")
    # Advanced search options
    logical_operator: str = "AND"  # AND, OR, NOT
    field_filters: Dict[str, str] = {}  # field-specific filters

class DashboardStats(BaseModel):
    total_logs: int
    error_count: int
    warning_count: int
    info_count: int
    sources: List[Dict[str, Any]]
    recent_errors: List[Dict[str, Any]]
    log_trend: List[Dict[str, Any]]

class SavedQuery(BaseModel):
    id: str
    name: str
    description: str
    query_data: Dict[str, Any]
    created_by: str
    created_at: datetime
    is_public: bool = False

class SavedQueryCreate(BaseModel):
    name: str
    description: str
    query_data: Dict[str, Any]
    is_public: bool = False

# In-memory stores (replace with database in production)
saved_queries: Dict[str, SavedQuery] = {}

# Helper function to get client IP
def get_client_ip(request: Request) -> str:
    """Extract client IP address from request"""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host

# --- API Endpoints ---
@app.get("/health")
def read_health():
    """Health check endpoint"""
    try:
        # Check Elasticsearch connection
        es_client.cluster.health()
        return {"status": "ok", "elasticsearch": "connected"}
    except Exception as e:
        return {"status": "error", "elasticsearch": "disconnected", "error": str(e)}

# --- Authentication Endpoints ---
@app.post("/api/v1/auth/register", response_model=User, status_code=201)
async def register_user(
    user_data: UserCreate,
    request: Request,
    current_user: User = Depends(require_admin)
):
    """Register a new user (Admin only)"""
    try:
        new_user = create_user(user_data)
        
        # Log audit event
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.USER_CREATE,
            resource="users",
            details={"new_user_id": new_user.id, "new_username": new_user.username, "role": new_user.role},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent")
        )
        
        return new_user
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating user: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create user")

@app.post("/api/v1/auth/login", response_model=Token)
async def login_user(user_data: UserLogin, request: Request):
    """Authenticate user and return access token"""
    try:
        user = authenticate_user(user_data.username, user_data.password)
        if not user:
            # Log failed login attempt
            log_user_action(
                user_id="unknown",
                username=user_data.username,
                action=AUDIT_ACTIONS.USER_LOGIN,
                resource="auth",
                details={"login_attempt": "failed"},
                ip_address=get_client_ip(request),
                user_agent=request.headers.get("User-Agent"),
                success=False,
                error_message="Invalid credentials"
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect username or password"
            )
        
        access_token = create_access_token(data={"sub": user.username})
        
        user_response = User(
            id=user.id,
            username=user.username,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            created_at=user.created_at,
            last_login=user.last_login
        )
        
        # Log successful login
        log_user_action(
            user_id=user.id,
            username=user.username,
            action=AUDIT_ACTIONS.USER_LOGIN,
            resource="auth",
            details={"login_attempt": "success"},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent")
        )
        
        return Token(
            access_token=access_token,
            token_type="bearer",
            user=user_response
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        raise HTTPException(status_code=500, detail="Login failed")

@app.get("/api/v1/auth/me", response_model=User)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """Get current user information"""
    return current_user

@app.get("/api/v1/auth/users", response_model=List[User])
async def get_users(
    request: Request,
    current_user: User = Depends(require_admin_or_analyst)
):
    """Get all users (Admin and Analyst only)"""
    try:
        users = []
        for user_id, user_data in users_db.items():
            users.append(User(
                id=user_data.id,
                username=user_data.username,
                email=user_data.email,
                role=user_data.role,
                is_active=user_data.is_active,
                created_at=user_data.created_at,
                last_login=user_data.last_login
            ))
        
        # Log the action
        log_user_action(
            current_user.username,
            AUDIT_ACTIONS.USER_LIST,
            "users",
            request.client.host,
            request.headers.get("user-agent", ""),
            success=True
        )
        
        return users
    except Exception as e:
        logger.error(f"Error getting users: {str(e)}")
        log_user_action(
            current_user.username,
            AUDIT_ACTIONS.USER_LIST,
            "users",
            request.client.host,
            request.headers.get("user-agent", ""),
            success=False,
            error_message=str(e)
        )
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/v1/auth/users/{user_id}")
async def update_user(
    user_id: str,
    user_update: dict,
    request: Request,
    current_user: User = Depends(require_admin)
):
    """Update user information (Admin only)"""
    try:
        if user_id not in users_db:
            raise HTTPException(status_code=404, detail="User not found")
        
        user_data = users_db[user_id]
        
        # Update allowed fields
        if "role" in user_update:
            user_data.role = user_update["role"]
        if "is_active" in user_update:
            user_data.is_active = user_update["is_active"]
        if "email" in user_update:
            user_data.email = user_update["email"]
        
        # Log the action
        log_user_action(
            current_user.username,
            AUDIT_ACTIONS.USER_UPDATE,
            f"user:{user_id}",
            request.client.host,
            request.headers.get("user-agent", ""),
            success=True
        )
        
        return {"message": "User updated successfully"}
    except Exception as e:
        logger.error(f"Error updating user: {str(e)}")
        log_user_action(
            current_user.username,
            AUDIT_ACTIONS.USER_UPDATE,
            f"user:{user_id}",
            request.client.host,
            request.headers.get("user-agent", ""),
            success=False,
            error_message=str(e)
        )
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/v1/auth/users/{user_id}")
async def delete_user(
    user_id: str,
    request: Request,
    current_user: User = Depends(require_admin)
):
    """Delete user (Admin only)"""
    try:
        if user_id not in users_db:
            raise HTTPException(status_code=404, detail="User not found")
        
        # Prevent self-deletion
        if user_id == current_user.id:
            raise HTTPException(status_code=400, detail="Cannot delete your own account")
        
        del users_db[user_id]
        
        # Log the action
        log_user_action(
            current_user.username,
            AUDIT_ACTIONS.USER_DELETE,
            f"user:{user_id}",
            request.client.host,
            request.headers.get("user-agent", ""),
            success=True
        )
        
        return {"message": "User deleted successfully"}
    except Exception as e:
        logger.error(f"Error deleting user: {str(e)}")
        log_user_action(
            current_user.username,
            AUDIT_ACTIONS.USER_DELETE,
            f"user:{user_id}",
            request.client.host,
            request.headers.get("user-agent", ""),
            success=False,
            error_message=str(e)
        )
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/auth/roles")
async def get_roles(current_user: User = Depends(require_admin)):
    """Get available roles"""
    return {
        "roles": [
            {"id": "Administrator", "name": "Administrator", "description": "Full system access"},
            {"id": "Analyst", "name": "Analyst", "description": "Log analysis and alerting"},
            {"id": "Viewer", "name": "Viewer", "description": "Read-only access"}
        ]
    }

@app.get("/api/v1/auth/rbac/status")
async def get_rbac_status(current_user: User = Depends(require_admin)):
    """Get RBAC system status and permissions"""
    try:
        # Get all users with their roles
        users_with_roles = []
        for user_id, user in users_db.items():
            users_with_roles.append({
                "id": user_id,
                "username": user.username,
                "role": user.role,
                "is_active": user.is_active,
                "permissions": get_role_permissions(user.role)
            })
        
        return {
            "rbac_enabled": True,
            "total_users": len(users_with_roles),
            "users": users_with_roles,
            "roles": [
                {"id": "Administrator", "permissions": get_role_permissions("Administrator")},
                {"id": "Analyst", "permissions": get_role_permissions("Analyst")},
                {"id": "Viewer", "permissions": get_role_permissions("Viewer")}
            ]
        }
    except Exception as e:
        logger.error(f"Error getting RBAC status: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

def get_role_permissions(role: str) -> List[str]:
    """Get permissions for a specific role"""
    permissions = {
        "Administrator": [
            "user_management", "system_config", "log_ingestion", "log_search", 
            "dashboard_access", "alert_management", "audit_access", "data_retention"
        ],
        "Analyst": [
            "log_ingestion", "log_search", "dashboard_access", "alert_management", 
            "saved_queries", "export_data"
        ],
        "Viewer": [
            "log_search", "dashboard_access", "view_alerts", "export_data"
        ]
    }
    return permissions.get(role, [])

@app.get("/api/v1/users")
async def get_users_alt(current_user: User = Depends(require_admin)):
    """Get all users - alternative endpoint for RBAC testing"""
    try:
        # Get all users from the users database
        users = []
        for user_id, user in users_db.items():
            users.append({
                "id": user_id,
                "username": user.username,
                "email": user.email,
                "role": user.role,
                "is_active": user.is_active
            })
        
        return {"users": users, "total": len(users)}
    except Exception as e:
        logger.error(f"Error getting users: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/auth/users", response_model=List[User])
    
    users = [
        User(
            id=user.id,
            username=user.username,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
            created_at=user.created_at,
            last_login=user.last_login
        )
        for user in users_db.values()
    ]
    
    # Log audit event
    log_user_action(
        user_id=current_user.id,
        username=current_user.username,
        action="view_users",
        resource="users",
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("User-Agent")
    )
    
    return users

@app.post("/api/v1/logs", status_code=202)
async def ingest_logs(
    log_entry: LogEntry,
    request: Request,
    current_user: User = Depends(require_admin_or_analyst)
):
    """Ingest a single log entry (Admin and Analyst only)"""
    try:
        if es_client is None:
            return {"status": "accepted", "message": "Log entry accepted (Elasticsearch not available)"}
            
        doc = {
            "timestamp": log_entry.timestamp.isoformat(),
            "level": log_entry.level.upper(),
            "source": log_entry.source,
            "message": log_entry.message,
            "details": log_entry.details,
            "host": log_entry.host,
            "service": log_entry.service,
            "@timestamp": log_entry.timestamp.isoformat(),
            "ingested_by": current_user.username
        }
        
        es_client.index(
            index="logs-analyzer",
            document=doc
        )
        
        # Log audit event
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.LOG_INGEST,
            resource="logs",
            details={"level": log_entry.level, "source": log_entry.source},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent")
        )
        
        logger.info(f"Log ingested by {current_user.username}: {log_entry.level} from {log_entry.source}")
        return {"status": "accepted", "message": "Log entry ingested successfully"}
    except Exception as e:
        logger.error(f"Error ingesting log: {str(e)}")
        
        # Log audit event for failure
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.LOG_INGEST,
            resource="logs",
            details={"error": str(e)},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent"),
            success=False,
            error_message=str(e)
        )
        
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/logs/batch", status_code=202)
async def ingest_logs_batch(
    log_entries: List[LogEntry],
    request: Request,
    current_user: User = Depends(require_admin_or_analyst)
):
    """Ingest multiple log entries in batch (Admin and Analyst only)"""
    try:
        actions = []
        for log_entry in log_entries:
            doc = {
                "timestamp": log_entry.timestamp.isoformat(),
                "level": log_entry.level.upper(),
                "source": log_entry.source,
                "message": log_entry.message,
                "details": log_entry.details,
                "host": log_entry.host,
                "service": log_entry.service,
                "@timestamp": log_entry.timestamp.isoformat(),
                "ingested_by": current_user.username
            }
            
            actions.append({
                "_index": "logs-analyzer",
                "_source": doc
            })
        
        from elasticsearch.helpers import bulk
        bulk(es_client, actions)
        
        # Log audit event
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.LOG_INGEST,
            resource="logs",
            details={"batch_size": len(log_entries), "type": "batch"},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent")
        )
        
        logger.info(f"Batch ingested by {current_user.username}: {len(log_entries)} log entries")
        return {"status": "accepted", "message": f"{len(log_entries)} log entries ingested successfully"}
    except Exception as e:
        logger.error(f"Error ingesting batch logs: {str(e)}")
        
        # Log audit event for failure
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.LOG_INGEST,
            resource="logs",
            details={"error": str(e), "type": "batch"},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent"),
            success=False,
            error_message=str(e)
        )
        
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/logs/multi-format", status_code=202)
async def ingest_multi_format_logs(
    request: Request,
    current_user: User = Depends(require_admin_or_analyst)
):
    """Ingest logs in multiple formats (JSON, CSV, key-value, Apache, Nginx, plain text)"""
    try:
        if es_client is None:
            return {"status": "accepted", "message": "Log entry accepted (Elasticsearch not available)"}
        
        # Get raw log data from request body
        body = await request.body()
        log_data = body.decode('utf-8')
        
        # Split into lines and parse each line
        log_lines = log_data.strip().split('\n')
        parsed_logs = []
        
        for line in log_lines:
            if line.strip():
                # Auto-detect and parse log format
                parsed_log = LogParser.auto_detect_and_parse(line)
                parsed_logs.append(parsed_log)
        
        # Index all parsed logs
        actions = []
        for parsed_log in parsed_logs:
            doc = {
                "timestamp": parsed_log["timestamp"],
                "level": parsed_log["level"].upper(),
                "source": parsed_log["source"],
                "message": sanitize_input(parsed_log["message"]),
                "details": parsed_log["details"],
                "host": parsed_log["host"],
                "service": parsed_log["service"],
                "@timestamp": parsed_log["timestamp"],
                "ingested_by": current_user.username,
                "format_detected": "auto"
            }
            
            actions.append({
                "_index": "logs-analyzer",
                "_source": doc
            })
        
        from elasticsearch.helpers import bulk
        bulk(es_client, actions)
        
        # Log audit event
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.LOG_INGEST,
            resource="logs",
            details={"batch_size": len(parsed_logs), "type": "multi_format"},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent")
        )
        
        logger.info(f"Multi-format logs ingested by {current_user.username}: {len(parsed_logs)} logs")
        return {"status": "accepted", "message": f"Successfully ingested {len(parsed_logs)} logs in multiple formats"}
        
    except Exception as e:
        logger.error(f"Error ingesting multi-format logs: {str(e)}")
        
        # Log audit event for failure
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.LOG_INGEST,
            resource="logs",
            details={"error": str(e)},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent"),
            success=False,
            error_message=str(e)
        )
        
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/logs/high-performance-batch", status_code=202)
async def ingest_high_performance_batch(
    request: Request,
    current_user: User = Depends(require_admin_or_analyst)
):
    """High-performance log ingestion endpoint optimized for 5000+ logs/sec"""
    try:
        if es_client is None:
            return {"status": "accepted", "message": "Log entries accepted (Elasticsearch not available)"}
        
        # Get raw log data
        body = await request.body()
        log_data = body.decode('utf-8')
        
        # Split into lines and process in chunks
        log_lines = log_data.strip().split('\n')
        
        # Prepare bulk actions with minimal processing for maximum speed
        actions = []
        current_time = datetime.utcnow().isoformat()
        
        for line in log_lines:
            if line.strip():
                # Minimal processing for maximum speed
                doc = {
                    "timestamp": current_time,
                    "level": "INFO",  # Default level for performance
                    "source": "bulk-import",
                    "message": line.strip(),
                    "details": {},
                    "host": "",
                    "service": "",
                    "@timestamp": current_time,
                    "ingested_by": current_user.username,
                    "bulk_mode": True
                }
                
                actions.append({
                    "_index": "logs-analyzer",
                    "_source": doc
                })
        
        # High-performance bulk indexing
        from elasticsearch.helpers import parallel_bulk
        
        success_count = 0
        error_count = 0
        
        # Optimize for maximum throughput
        for success, info in parallel_bulk(
            es_client, 
            actions,
            chunk_size=2000,  # Larger chunks
            max_chunk_bytes=20971520,  # 20MB chunks
            thread_count=8,  # More threads
            queue_size=8,
            refresh=False  # Don't refresh immediately for performance
        ):
            if success:
                success_count += 1
            else:
                error_count += 1
        
        # Minimal audit logging for performance
        if len(log_lines) > 100:  # Only audit large batches
            log_user_action(
                user_id=current_user.id,
                username=current_user.username,
                action=AUDIT_ACTIONS.LOG_INGEST,
                resource="logs",
                details={"batch_size": len(log_lines), "type": "high_performance", "success_count": success_count},
                ip_address=get_client_ip(request),
                user_agent=request.headers.get("User-Agent")
            )
        
        return {
            "status": "accepted", 
            "message": f"High-performance ingestion: {success_count}/{len(log_lines)} logs processed",
            "success_count": success_count,
            "error_count": error_count,
            "performance_mode": "optimized"
        }
        
    except Exception as e:
        logger.error(f"Error in high-performance ingestion: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/logs/format-detect", status_code=200)
async def detect_log_format(
    request: Request,
    current_user: User = Depends(require_any_role)
):
    """Detect log format from sample data"""
    try:
        body = await request.body()
        log_data = body.decode('utf-8')
        log_lines = log_data.strip().split('\n')
        
        # Detect format
        detected_format = LogFormatDetector.detect_format(log_lines)
        
        # Parse sample lines to show structure
        sample_parsed = []
        for line in log_lines[:3]:  # Show first 3 parsed lines
            if line.strip():
                parsed = LogParser.auto_detect_and_parse(line)
                sample_parsed.append(parsed)
        
        return {
            "detected_format": detected_format,
            "sample_parsed": sample_parsed,
            "total_lines": len(log_lines)
        }
        
    except Exception as e:
        logger.error(f"Error detecting log format: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/logs/search")
async def search_logs(
    query: LogQuery,
    request: Request,
    current_user: User = Depends(require_any_role)
):
    """Search logs with advanced filtering (All authenticated users)"""
    try:
        # Build Elasticsearch query with enhanced logical operators
        if query.logical_operator.upper() == "OR":
            es_query = {"bool": {"should": [], "minimum_should_match": 1}}
            bool_key = "should"
        elif query.logical_operator.upper() == "NOT":
            es_query = {"bool": {"must_not": []}}
            bool_key = "must_not"
        else:  # Default to AND
            es_query = {"bool": {"must": []}}
            bool_key = "must"
        
        # Add main query
        if query.query:
            es_query["bool"][bool_key].append({
                "multi_match": {
                    "query": query.query,
                    "fields": ["message", "details.*", "host", "service"]
                }
            })
        
        # Add standard filters (always use "must" for these)
        if "must" not in es_query["bool"]:
            es_query["bool"]["must"] = []
        
        if query.level:
            es_query["bool"]["must"].append({
                "term": {"level": query.level.upper()}
            })
        
        if query.source:
            es_query["bool"]["must"].append({
                "term": {"source": query.source}
            })
        
        # Add field-specific filters
        for field, value in query.field_filters.items():
            if value:
                es_query["bool"]["must"].append({
                    "term": {field: value}
                })
        
        # Add time range filter
        if query.start_time or query.end_time:
            time_range = {}
            if query.start_time:
                time_range["gte"] = query.start_time.isoformat()
            if query.end_time:
                time_range["lte"] = query.end_time.isoformat()
            
            es_query["bool"]["must"].append({
                "range": {"timestamp": time_range}
            })
        
        # Execute search
        response = es_client.search(
            index="logs-analyzer",
            query=es_query,
            size=query.size,
            from_=query.from_,
            sort=[{"timestamp": {"order": "desc"}}]
        )
        
        hits = response["hits"]["hits"]
        logs = [hit["_source"] for hit in hits]
        
        # Log audit event
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.LOG_SEARCH,
            resource="logs",
            details={
                "query": query.query or "",
                "level": query.level or "",
                "source": query.source or "",
                "results_count": len(logs),
                "logical_operator": query.logical_operator
            },
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent")
        )
        
        return {
            "logs": logs,
            "total": response["hits"]["total"]["value"],
            "took": response["took"],
            "query_info": {
                "logical_operator": query.logical_operator,
                "filters_applied": {
                    "query": bool(query.query),
                    "level": bool(query.level),
                    "source": bool(query.source),
                    "time_range": bool(query.start_time or query.end_time),
                    "field_filters": len(query.field_filters)
                }
            }
        }
    except Exception as e:
        logger.error(f"Error searching logs: {str(e)}")
        
        # Log audit event for failure
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.LOG_SEARCH,
            resource="logs",
            details={"error": str(e)},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent"),
            success=False,
            error_message=str(e)
        )
        
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/logs/sources")
async def get_log_sources():
    """Get available log sources"""
    try:
        if es_client is None:
            return {"sources": []}
        
        # Check if index exists
        index_exists = es_client.indices.exists(index="logs-analyzer")
        if not index_exists:
            return {"sources": [], "message": "No logs indexed yet"}
        
        response = es_client.search(
            index="logs-analyzer",
            aggs={
                "sources": {
                    "terms": {"field": "source.keyword", "size": 50}
                }
            },
            size=0
        )
        
        sources = []
        if "aggregations" in response and "sources" in response["aggregations"]:
            for bucket in response["aggregations"]["sources"]["buckets"]:
                sources.append({
                    "name": bucket["key"],
                    "count": bucket["doc_count"]
                })
        
        return {"sources": sources}
    except Exception as e:
        logger.error(f"Error getting log sources: {str(e)}")
        # Return empty sources instead of failing
        return {"sources": [], "error": str(e)}

@app.get("/api/v1/logs/levels")
async def get_log_levels():
    """Get log level distribution"""
    try:
        if es_client is None:
            return {"levels": []}
        
        # Check if index exists
        index_exists = es_client.indices.exists(index="logs-analyzer")
        if not index_exists:
            return {"levels": [], "message": "No logs indexed yet"}
        
        response = es_client.search(
            index="logs-analyzer",
            aggs={
                "levels": {
                    "terms": {"field": "level.keyword", "size": 10}
                }
            },
            size=0
        )
        
        levels = []
        if "aggregations" in response and "levels" in response["aggregations"]:
            for bucket in response["aggregations"]["levels"]["buckets"]:
                levels.append({
                    "level": bucket["key"],
                    "count": bucket["doc_count"]
                })
        
        return {"levels": levels}
    except Exception as e:
        logger.error(f"Error getting log levels: {str(e)}")
        return {"levels": [], "error": str(e)}

@app.get("/api/v1/system/index/status")
async def get_index_status(current_user: User = Depends(require_admin)):
    """Get Elasticsearch index status and health"""
    try:
        if es_client is None:
            raise HTTPException(status_code=503, detail="Elasticsearch not available")
        
        # Get cluster health
        cluster_health = es_client.cluster.health()
        
        # Check if index exists
        index_exists = es_client.indices.exists(index="logs-analyzer")
        
        if index_exists:
            # Get index stats
            index_stats = es_client.indices.stats(index="logs-analyzer")
            
            # Get index settings
            index_settings = es_client.indices.get_settings(index="logs-analyzer")
            
            # Get mapping
            index_mapping = es_client.indices.get_mapping(index="logs-analyzer")
            
            return {
                "cluster_health": cluster_health,
                "index_exists": True,
                "index_stats": index_stats,
                "index_settings": index_settings,
                "index_mapping": index_mapping
            }
        else:
            return {
                "cluster_health": cluster_health,
                "index_exists": False,
                "message": "Index 'logs-analyzer' does not exist"
            }
    except Exception as e:
        logger.error(f"Error getting index status: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/system/index/reindex")
async def reindex_logs(current_user: User = Depends(require_admin)):
    """Reindex logs for data integrity"""
    try:
        if es_client is None:
            raise HTTPException(status_code=503, detail="Elasticsearch not available")
        
        # Check if index exists
        index_exists = es_client.indices.exists(index="logs-analyzer")
        
        if not index_exists:
            # Create index with proper mapping
            mapping = {
                "mappings": {
                    "properties": {
                        "timestamp": {"type": "date"},
                        "@timestamp": {"type": "date"},
                        "level": {"type": "keyword"},
                        "source": {"type": "keyword"},
                        "message": {"type": "text"},
                        "host": {"type": "keyword"},
                        "service": {"type": "keyword"},
                        "ingested_by": {"type": "keyword"},
                        "details": {"type": "object"}
                    }
                }
            }
            
            es_client.indices.create(index="logs-analyzer", body=mapping)
            return {"message": "Index created with proper mapping", "status": "success"}
        else:
            # Update mapping if needed
            try:
                es_client.indices.put_mapping(
                    index="logs-analyzer",
                    body={
                        "properties": {
                            "timestamp": {"type": "date"},
                            "@timestamp": {"type": "date"},
                            "level": {"type": "keyword"},
                            "source": {"type": "keyword"},
                            "message": {"type": "text"},
                            "host": {"type": "keyword"},
                            "service": {"type": "keyword"},
                            "ingested_by": {"type": "keyword"},
                            "details": {"type": "object"}
                        }
                    }
                )
                return {"message": "Index mapping updated", "status": "success"}
            except Exception as mapping_error:
                logger.warning(f"Could not update mapping: {str(mapping_error)}")
                return {"message": "Index exists but mapping update failed", "status": "partial"}
                
    except Exception as e:
        logger.error(f"Error reindexing logs: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
    """Get available log sources"""
    try:
        response = es_client.search(
            index="logs-analyzer",
            aggs={
                "sources": {
                    "terms": {
                        "field": "source",
                        "size": 50
                    }
                }
            },
            size=0
        )
        
        sources = []
        if "aggregations" in response:
            for bucket in response["aggregations"]["sources"]["buckets"]:
                sources.append({
                    "name": bucket["key"],
                    "count": bucket["doc_count"]
                })
        
        return {"sources": sources}
    except Exception as e:
        logger.error(f"Error getting log sources: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/dashboard/stats")
async def get_dashboard_stats():
    """Get dashboard statistics"""
    try:
        # Get time range for recent data (last 24 hours)
        end_time = datetime.utcnow()
        start_time = end_time - timedelta(hours=24)
        
        # Aggregate query for statistics
        response = es_client.search(
            index="logs-analyzer",
            query={
                "range": {
                    "timestamp": {
                        "gte": start_time.isoformat(),
                        "lte": end_time.isoformat()
                    }
                }
            },
            aggs={
                "levels": {
                    "terms": {"field": "level.keyword"}
                },
                "sources": {
                    "terms": {"field": "source.keyword", "size": 10}
                },
                "hourly_trend": {
                    "date_histogram": {
                        "field": "timestamp",
                        "fixed_interval": "1h"
                    }
                }
            },
            size=0
        )
        
        # Process aggregations
        total_logs = response["hits"]["total"]["value"]
        
        # Level counts
        levels = {"ERROR": 0, "WARNING": 0, "INFO": 0}
        if "aggregations" in response:
            for bucket in response["aggregations"]["levels"]["buckets"]:
                levels[bucket["key"]] = bucket["doc_count"]
        
        # Sources
        sources = []
        if "aggregations" in response:
            for bucket in response["aggregations"]["sources"]["buckets"]:
                sources.append({
                    "name": bucket["key"],
                    "count": bucket["doc_count"]
                })
        
        # Log trend
        log_trend = []
        if "aggregations" in response:
            for bucket in response["aggregations"]["hourly_trend"]["buckets"]:
                log_trend.append({
                    "timestamp": bucket["key_as_string"],
                    "count": bucket["doc_count"]
                })
        
        # Get recent errors
        error_response = es_client.search(
            index="logs-analyzer",
            query={
                "bool": {
                    "must": [
                        {"term": {"level": "ERROR"}},
                        {"range": {"timestamp": {"gte": start_time.isoformat()}}}
                    ]
                }
            },
            size=5,
            sort=[{"timestamp": {"order": "desc"}}]
        )
        
        recent_errors = [hit["_source"] for hit in error_response["hits"]["hits"]]
        
        return DashboardStats(
            total_logs=total_logs,
            error_count=levels["ERROR"],
            warning_count=levels["WARNING"],
            info_count=levels["INFO"],
            sources=sources,
            recent_errors=recent_errors,
            log_trend=log_trend
        )
    except Exception as e:
        logger.error(f"Error getting dashboard stats: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/dashboard/charts")
async def get_dashboard_charts(
    chart_type: str = Query(..., description="Type of chart: line, bar, pie"),
    time_range: str = Query("24h", description="Time range: 1h, 24h, 7d, 30d")
):
    """Get chart data for dashboard visualizations"""
    try:
        # Calculate time range
        end_time = datetime.utcnow()
        if time_range == "1h":
            start_time = end_time - timedelta(hours=1)
            interval = "5m"
        elif time_range == "24h":
            start_time = end_time - timedelta(hours=24)
            interval = "1h"
        elif time_range == "7d":
            start_time = end_time - timedelta(days=7)
            interval = "1d"
        elif time_range == "30d":
            start_time = end_time - timedelta(days=30)
            interval = "1d"
        else:
            start_time = end_time - timedelta(hours=24)
            interval = "1h"
        
        if chart_type == "line":
            # Line chart - log volume over time
            response = es_client.search(
                index="logs-analyzer",
                query={
                    "range": {
                        "timestamp": {
                            "gte": start_time.isoformat(),
                            "lte": end_time.isoformat()
                        }
                    }
                },
                aggs={
                    "log_volume": {
                        "date_histogram": {
                            "field": "timestamp",
                            "fixed_interval": interval
                        }
                    }
                },
                size=0
            )
            
            data = []
            if "aggregations" in response:
                for bucket in response["aggregations"]["log_volume"]["buckets"]:
                    data.append({
                        "timestamp": bucket["key_as_string"],
                        "count": bucket["doc_count"]
                    })
            
            return {"chart_type": "line", "data": data, "title": "Log Volume Over Time"}
            
        elif chart_type == "bar":
            # Bar chart - log levels distribution
            response = es_client.search(
                index="logs-analyzer",
                query={
                    "range": {
                        "timestamp": {
                            "gte": start_time.isoformat(),
                            "lte": end_time.isoformat()
                        }
                    }
                },
                aggs={
                                    "levels": {
                    "terms": {"field": "level.keyword"}
                }
                },
                size=0
            )
            
            data = []
            if "aggregations" in response:
                for bucket in response["aggregations"]["levels"]["buckets"]:
                    data.append({
                        "level": bucket["key"],
                        "count": bucket["doc_count"]
                    })
            
            return {"chart_type": "bar", "data": data, "title": "Log Levels Distribution"}
            
        elif chart_type == "pie":
            # Pie chart - top sources
            response = es_client.search(
                index="logs-analyzer",
                query={
                    "range": {
                        "timestamp": {
                            "gte": start_time.isoformat(),
                            "lte": end_time.isoformat()
                        }
                    }
                },
                aggs={
                                    "sources": {
                    "terms": {"field": "source.keyword", "size": 10}
                }
                },
                size=0
            )
            
            data = []
            if "aggregations" in response:
                for bucket in response["aggregations"]["sources"]["buckets"]:
                    data.append({
                        "source": bucket["key"],
                        "count": bucket["doc_count"]
                    })
            
            return {"chart_type": "pie", "data": data, "title": "Top Sources"}
        
        else:
            raise HTTPException(status_code=400, detail="Invalid chart type")
            
    except Exception as e:
        logger.error(f"Error getting chart data: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/dashboard/custom")
async def get_custom_dashboards(current_user: User = Depends(require_any_role)):
    """Get custom dashboards for the user"""
    try:
        # For now, return a default dashboard
        # In production, this would fetch from database
        default_dashboard = {
            "id": "default",
            "name": "Default Dashboard",
            "description": "Default system dashboard",
            "widgets": [
                {
                    "id": "log_volume",
                    "type": "line",
                    "title": "Log Volume",
                    "position": {"x": 0, "y": 0, "w": 6, "h": 4}
                },
                {
                    "id": "log_levels",
                    "type": "bar",
                    "title": "Log Levels",
                    "position": {"x": 6, "y": 0, "w": 6, "h": 4}
                },
                {
                    "id": "top_sources",
                    "type": "pie",
                    "title": "Top Sources",
                    "position": {"x": 0, "y": 4, "w": 6, "h": 4}
                },
                {
                    "id": "recent_errors",
                    "type": "table",
                    "title": "Recent Errors",
                    "position": {"x": 6, "y": 4, "w": 6, "h": 4}
                }
            ]
        }
        
        return {"dashboards": [default_dashboard]}
        
    except Exception as e:
        logger.error(f"Error getting custom dashboards: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/v1/dashboard/custom")
async def create_custom_dashboard(
    dashboard_data: dict,
    current_user: User = Depends(require_any_role)
):
    """Create a custom dashboard"""
    try:
        # In production, this would save to database
        dashboard_id = f"dashboard_{int(time.time())}"
        dashboard = {
            "id": dashboard_id,
            "name": dashboard_data.get("name", "Custom Dashboard"),
            "description": dashboard_data.get("description", ""),
            "widgets": dashboard_data.get("widgets", []),
            "created_by": current_user.username,
            "created_at": datetime.utcnow().isoformat()
        }
        
        return {"dashboard": dashboard, "message": "Dashboard created successfully"}
        
    except Exception as e:
        logger.error(f"Error creating custom dashboard: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/logs/levels")
async def get_log_levels():
    """Get available log levels"""
    try:
        response = es_client.search(
            index="logs-analyzer",
            aggs={
                "levels": {
                    "terms": {
                        "field": "level",
                        "size": 10
                    }
                }
            },
            size=0
        )
        
        levels = []
        if "aggregations" in response:
            for bucket in response["aggregations"]["levels"]["buckets"]:
                levels.append({
                    "name": bucket["key"],
                    "count": bucket["doc_count"]
                })
        
        return {"levels": levels}
    except Exception as e:
        logger.error(f"Error getting log levels: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# --- Alerting Endpoints ---
@app.post("/api/v1/alerts/rules", response_model=AlertRule, status_code=201)
async def create_alert_rule(
    rule_data: AlertRuleCreate,
    request: Request,
    current_user: User = Depends(require_admin_or_analyst)
):
    """Create a new alert rule (Admin and Analyst only)"""
    try:
        rule = alert_manager.create_rule(rule_data, current_user.id)
        
        # Log audit event
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action=AUDIT_ACTIONS.ALERT_CREATE,
            resource="alerts",
            details={"rule_name": rule.name, "severity": rule.severity},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent")
        )
        
        return rule
    except Exception as e:
        logger.error(f"Error creating alert rule: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/alerts/rules", response_model=List[AlertRule])
async def get_alert_rules(current_user: User = Depends(require_any_role)):
    """Get all alert rules"""
    return alert_manager.get_rules()

@app.get("/api/v1/alerts", response_model=Dict[str, Any])
async def get_alerts(
    acknowledged: Optional[bool] = None,
    severity: Optional[str] = None,
    start_time: Optional[datetime] = None,
    end_time: Optional[datetime] = None,
    size: int = 100,
    from_: int = Query(0, alias="from"),
    current_user: User = Depends(require_any_role)
):
    """Get alerts with filtering"""
    return alert_manager.get_alerts(acknowledged, severity, start_time, end_time, size, from_)

@app.put("/api/v1/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(
    alert_id: str,
    request: Request,
    current_user: User = Depends(require_any_role)
):
    """Acknowledge an alert"""
    success = alert_manager.acknowledge_alert(alert_id, current_user.id)
    if not success:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    # Log audit event
    log_user_action(
        user_id=current_user.id,
        username=current_user.username,
        action="acknowledge_alert",
        resource="alerts",
        details={"alert_id": alert_id},
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("User-Agent")
    )
    
    return {"message": "Alert acknowledged successfully"}

# --- Saved Queries Endpoints ---
@app.post("/api/v1/queries", response_model=SavedQuery, status_code=201)
async def create_saved_query(
    query_data: SavedQueryCreate,
    request: Request,
    current_user: User = Depends(require_any_role)
):
    """Create a saved query"""
    import secrets
    
    query_id = secrets.token_urlsafe(16)
    saved_query = SavedQuery(
        id=query_id,
        name=query_data.name,
        description=query_data.description,
        query_data=query_data.query_data,
        created_by=current_user.id,
        created_at=datetime.utcnow(),
        is_public=query_data.is_public
    )
    
    saved_queries[query_id] = saved_query
    
    # Log audit event
    log_user_action(
        user_id=current_user.id,
        username=current_user.username,
        action="create_saved_query",
        resource="queries",
        details={"query_name": query_data.name, "is_public": query_data.is_public},
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("User-Agent")
    )
    
    return saved_query

@app.get("/api/v1/queries", response_model=List[SavedQuery])
async def get_saved_queries(current_user: User = Depends(require_any_role)):
    """Get saved queries (user's own + public queries)"""
    user_queries = [
        query for query in saved_queries.values()
        if query.created_by == current_user.id or query.is_public
    ]
    return user_queries

@app.delete("/api/v1/queries/{query_id}")
async def delete_saved_query(
    query_id: str,
    request: Request,
    current_user: User = Depends(require_any_role)
):
    """Delete a saved query"""
    if query_id not in saved_queries:
        raise HTTPException(status_code=404, detail="Query not found")
    
    query = saved_queries[query_id]
    
    # Check permissions
    if query.created_by != current_user.id and current_user.role != "Administrator":
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    del saved_queries[query_id]
    
    # Log audit event
    log_user_action(
        user_id=current_user.id,
        username=current_user.username,
        action="delete_saved_query",
        resource="queries",
        details={"query_id": query_id, "query_name": query.name},
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("User-Agent")
    )
    
    return {"message": "Query deleted successfully"}

# --- Audit Logs Endpoints ---
@app.get("/api/v1/audit/logs")
async def get_audit_logs(
    user_id: Optional[str] = None,
    action: Optional[str] = None,
    resource: Optional[str] = None,
    start_time: Optional[datetime] = None,
    end_time: Optional[datetime] = None,
    size: int = 100,
    from_: int = Query(0, alias="from"),
    current_user: User = Depends(require_admin)
):
    """Get audit logs (Admin only)"""
    return audit_logger.get_audit_logs(user_id, action, resource, start_time, end_time, size, from_)

# --- Data Retention Endpoints ---
@app.post("/api/v1/system/retention/apply")
async def apply_retention_policy(
    request: Request,
    retention_days: int = Query(30, description="Number of days to retain logs"),
    current_user: User = Depends(require_admin)
):
    """Apply data retention policy (Admin only)"""
    try:
        cutoff_date = datetime.utcnow() - timedelta(days=retention_days)
        
        # Delete old logs
        delete_query = {
            "range": {
                "timestamp": {
                    "lt": cutoff_date.isoformat()
                }
            }
        }
        
        response = es_client.delete_by_query(
            index="logs-analyzer",
            query=delete_query
        )
        
        deleted_count = response.get("deleted", 0)
        
        # Log audit event
        log_user_action(
            user_id=current_user.id,
            username=current_user.username,
            action="apply_retention_policy",
            resource="system",
            details={"retention_days": retention_days, "deleted_count": deleted_count},
            ip_address=get_client_ip(request),
            user_agent=request.headers.get("User-Agent")
        )
        
        return {
            "message": f"Retention policy applied successfully",
            "deleted_logs": deleted_count,
            "retention_days": retention_days,
            "cutoff_date": cutoff_date.isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error applying retention policy: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Initialize Elasticsearch index template
# --- WebSocket Endpoints ---
@app.websocket("/ws/{channel}")
async def websocket_handler(websocket: WebSocket, channel: str = "general"):
    """WebSocket endpoint for real-time communication"""
    await websocket_endpoint(websocket, channel)

@app.websocket("/ws")
async def websocket_general(websocket: WebSocket):
    """General WebSocket endpoint"""
    await websocket_endpoint(websocket, "general")

# --- Performance Monitoring ---
@app.middleware("http")
async def security_and_performance_middleware(request: Request, call_next):
    """Security and performance monitoring middleware"""
    start_time = time.time()
    
    # Add security headers
    response = await call_next(request)
    
    # Add security headers to response
    for header, value in SECURITY_HEADERS.items():
        response.headers[header] = value
    
    # Performance monitoring
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = str(process_time)
    
    # Log slow requests
    if process_time > 1.0:  # Log requests taking more than 1 second
        logger.warning(f"Slow request: {request.method} {request.url.path} took {process_time:.2f}s")
    
    return response
    """Monitor request performance and log metrics"""
    start_time = datetime.utcnow()
    
    # Process the request
    response = await call_next(request)
    
    # Calculate processing time
    process_time = (datetime.utcnow() - start_time).total_seconds()
    
    # Log performance metrics for monitoring
    if process_time > 1.0:  # Log slow requests (>1 second)
        logger.warning(f"Slow request: {request.method} {request.url.path} took {process_time:.2f}s")
    
    # Add performance headers
    response.headers["X-Process-Time"] = str(process_time)
    response.headers["X-Timestamp"] = start_time.isoformat()
    
    # Store performance metrics (could be sent to monitoring system)
    performance_data = {
        "timestamp": start_time.isoformat(),
        "method": request.method,
        "path": request.url.path,
        "status_code": response.status_code,
        "process_time": process_time,
        "user_agent": request.headers.get("User-Agent", ""),
        "ip_address": request.client.host
    }
    
    # In production, you might want to send this to a monitoring service
    # like Prometheus, DataDog, or store in a separate monitoring index
    
    return response

@app.get("/api/v1/system/performance")
async def get_performance_metrics(current_user: User = Depends(require_admin)):
    """Get system performance metrics (Admin only)"""
    try:
        # Get Elasticsearch cluster stats
        es_stats = es_client.cluster.stats()
        es_health = es_client.cluster.health()
        
        # Get recent performance data (you could store this in ES)
        performance_metrics = {
            "elasticsearch": {
                "status": es_health["status"],
                "number_of_nodes": es_health["number_of_nodes"],
                "active_primary_shards": es_health["active_primary_shards"],
                "active_shards": es_health["active_shards"],
                "relocating_shards": es_health["relocating_shards"],
                "initializing_shards": es_health["initializing_shards"],
                "unassigned_shards": es_health["unassigned_shards"]
            },
            "cluster_stats": {
                "indices_count": es_stats["indices"]["count"],
                "docs_count": es_stats["indices"]["docs"]["count"],
                "store_size_bytes": es_stats["indices"]["store"]["size_in_bytes"]
            },
            "active_connections": {
                "websocket_alerts": len(manager.active_connections.get("alerts", set())),
                "websocket_general": len(manager.active_connections.get("general", set())),
                "websocket_logs": len(manager.active_connections.get("logs", set()))
            },
            "alert_system": {
                "active_rules": len(alert_manager.get_rules()),
                "monitoring_status": alert_manager.running
            }
        }
        
        return performance_metrics
        
    except Exception as e:
        logger.error(f"Error getting performance metrics: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.on_event("startup")
async def startup_event():
    """Initialize the application on startup"""
    try:
        # Initialize default users
        init_default_users()
        logger.info("Default users initialized")
        
        # Create index template for logs
        index_template = {
            "index_patterns": ["logs-analyzer*"],
            "template": {
                "mappings": {
                    "properties": {
                        "timestamp": {"type": "date"},
                        "@timestamp": {"type": "date"},
                        "level": {"type": "keyword"},
                        "source": {"type": "keyword"},
                        "message": {"type": "text"},
                        "host": {"type": "keyword"},
                        "service": {"type": "keyword"},
                        "details": {"type": "object"},
                        "ingested_by": {"type": "keyword"}
                    }
                }
            }
        }
        
        es_client.indices.put_index_template(
            name="logs-analyzer-template",
            body=index_template
        )
        logger.info("Elasticsearch index template created successfully")
        
        # Start alert monitoring
        alert_manager.start_monitoring()
        logger.info("Alert monitoring started")
        
        # Create default alert rules
        try:
            from .auth import get_user_by_username
            admin_user = get_user_by_username("admin")
            if admin_user:
                # Create a default error alert rule
                default_rule = AlertRuleCreate(
                    name="High Error Rate",
                    description="Alert when error logs exceed 10 per 5 minutes",
                    query='{"term": {"level": "ERROR"}}',
                    condition="count",
                    threshold=10.0,
                    time_window=5,
                    severity="high",
                    email_recipients=["admin@loganalyzer.com"]
                )
                alert_manager.create_rule(default_rule, admin_user.id)
                logger.info("Default alert rule created")
        except Exception as e:
            logger.warning(f"Could not create default alert rule: {str(e)}")
        
        # Broadcast system startup notification
        await manager.broadcast_system_notification({
            "type": "system",
            "title": "System Started",
            "message": "Log Analyzer system has started successfully",
            "timestamp": datetime.utcnow().isoformat()
        })
        
    except Exception as e:
        logger.error(f"Error during startup: {str(e)}")

@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup on application shutdown"""
    try:
        alert_manager.stop_monitoring()
        logger.info("Alert monitoring stopped")
    except Exception as e:
        logger.error(f"Error during shutdown: {str(e)}")