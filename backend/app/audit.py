import os
from datetime import datetime
from typing import Optional, Dict, Any
from elasticsearch import Elasticsearch
from pydantic import BaseModel
import logging

logger = logging.getLogger(__name__)

# Audit action constants
class AUDIT_ACTIONS:
    USER_LOGIN = "USER_LOGIN"
    USER_LOGOUT = "USER_LOGOUT"
    USER_CREATE = "USER_CREATE"
    USER_UPDATE = "USER_UPDATE"
    USER_DELETE = "USER_DELETE"
    USER_LIST = "USER_LIST"
    LOG_INGEST = "LOG_INGEST"
    LOG_SEARCH = "LOG_SEARCH"
    LOG_EXPORT = "LOG_EXPORT"
    ALERT_CREATE = "ALERT_CREATE"
    ALERT_UPDATE = "ALERT_UPDATE"
    ALERT_DELETE = "ALERT_DELETE"
    DASHBOARD_CREATE = "DASHBOARD_CREATE"
    DASHBOARD_UPDATE = "DASHBOARD_UPDATE"
    DASHBOARD_DELETE = "DASHBOARD_DELETE"
    SYSTEM_CONFIG = "SYSTEM_CONFIG"
    SYSTEM_BACKUP = "SYSTEM_BACKUP"
    SYSTEM_RESTORE = "SYSTEM_RESTORE"

# Elasticsearch connection for audit logs
ES_HOST = os.getenv("ELASTICSEARCH_HOSTS", "http://elasticsearch:9200")
es_client = Elasticsearch(hosts=[ES_HOST])

class AuditEvent(BaseModel):
    timestamp: datetime
    user_id: str
    username: str
    action: str
    resource: str
    details: Dict[str, Any] = {}
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    success: bool = True
    error_message: Optional[str] = None

class AuditLogger:
    def __init__(self):
        self.index_name = "audit-logs"
        self._ensure_index_template()
    
    def _ensure_index_template(self):
        """Ensure audit log index template exists"""
        try:
            template = {
                "index_patterns": ["audit-logs*"],
                "template": {
                    "mappings": {
                        "properties": {
                            "timestamp": {"type": "date"},
                            "user_id": {"type": "keyword"},
                            "username": {"type": "keyword"},
                            "action": {"type": "keyword"},
                            "resource": {"type": "keyword"},
                            "details": {"type": "object"},
                            "ip_address": {"type": "ip"},
                            "user_agent": {"type": "text"},
                            "success": {"type": "boolean"},
                            "error_message": {"type": "text"}
                        }
                    }
                }
            }
            
            es_client.indices.put_index_template(
                name="audit-logs-template",
                body=template
            )
        except Exception as e:
            logger.error(f"Failed to create audit log template: {e}")
    
    def log_action(self, 
                   user_id: str,
                   username: str,
                   action: str,
                   resource: str,
                   details: Dict[str, Any] = None,
                   ip_address: str = None,
                   user_agent: str = None,
                   success: bool = True,
                   error_message: str = None):
        """Log an audit event"""
        try:
            audit_event = AuditEvent(
                timestamp=datetime.utcnow(),
                user_id=user_id,
                username=username,
                action=action,
                resource=resource,
                details=details or {},
                ip_address=ip_address,
                user_agent=user_agent,
                success=success,
                error_message=error_message
            )
            
            doc = audit_event.dict()
            doc["timestamp"] = doc["timestamp"].isoformat()
            
            es_client.index(
                index=self.index_name,
                document=doc
            )
            
        except Exception as e:
            logger.error(f"Failed to log audit event: {e}")
    
    def get_audit_logs(self, 
                       user_id: str = None,
                       action: str = None,
                       resource: str = None,
                       start_time: datetime = None,
                       end_time: datetime = None,
                       size: int = 100,
                       from_: int = 0):
        """Retrieve audit logs with filtering"""
        try:
            query = {"bool": {"must": []}}
            
            if user_id:
                query["bool"]["must"].append({"term": {"user_id": user_id}})
            
            if action:
                query["bool"]["must"].append({"term": {"action": action}})
            
            if resource:
                query["bool"]["must"].append({"term": {"resource": resource}})
            
            if start_time or end_time:
                time_range = {}
                if start_time:
                    time_range["gte"] = start_time.isoformat()
                if end_time:
                    time_range["lte"] = end_time.isoformat()
                query["bool"]["must"].append({"range": {"timestamp": time_range}})
            
            response = es_client.search(
                index=self.index_name,
                query=query,
                size=size,
                from_=from_,
                sort=[{"timestamp": {"order": "desc"}}]
            )
            
            logs = [hit["_source"] for hit in response["hits"]["hits"]]
            total = response["hits"]["total"]["value"]
            
            return {"logs": logs, "total": total}
            
        except Exception as e:
            logger.error(f"Failed to retrieve audit logs: {e}")
            return {"logs": [], "total": 0}

# Global audit logger instance
audit_logger = AuditLogger()

def log_user_action(user_id: str, 
                   username: str,
                   action: str,
                   resource: str = "",
                   details: Dict[str, Any] = None,
                   ip_address: str = None,
                   user_agent: str = None,
                   success: bool = True,
                   error_message: str = None):
    """Convenience function to log user actions"""
    audit_logger.log_action(
        user_id=user_id,
        username=username,
        action=action,
        resource=resource,
        details=details,
        ip_address=ip_address,
        user_agent=user_agent,
        success=success,
        error_message=error_message
    )