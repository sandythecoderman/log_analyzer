import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from elasticsearch import Elasticsearch
from pydantic import BaseModel, Field
import asyncio
import logging
import re
from threading import Thread
import time

logger = logging.getLogger(__name__)

# Email configuration
SMTP_SERVER = os.getenv("SMTP_SERVER", "localhost")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
FROM_EMAIL = os.getenv("FROM_EMAIL", "alerts@loganalyzer.com")

# Elasticsearch connection
ES_HOST = os.getenv("ELASTICSEARCH_HOSTS", "http://elasticsearch:9200")
es_client = Elasticsearch(hosts=[ES_HOST])

class AlertRule(BaseModel):
    id: str
    name: str
    description: str
    query: str  # Elasticsearch query
    condition: str  # "count", "rate", "threshold"
    threshold: float
    time_window: int  # minutes
    severity: str  # "low", "medium", "high", "critical"
    enabled: bool = True
    email_recipients: List[str] = []
    created_by: str
    created_at: datetime
    last_triggered: Optional[datetime] = None
    trigger_count: int = 0

class AlertRuleCreate(BaseModel):
    name: str
    description: str
    query: str
    condition: str = "count"
    threshold: float
    time_window: int = 5
    severity: str = "medium"
    email_recipients: List[str] = []

class Alert(BaseModel):
    id: str
    rule_id: str
    rule_name: str
    message: str
    severity: str
    value: float
    threshold: float
    timestamp: datetime
    acknowledged: bool = False
    acknowledged_by: Optional[str] = None
    acknowledged_at: Optional[datetime] = None

class AlertNotification:
    def __init__(self):
        self.smtp_configured = bool(SMTP_USERNAME and SMTP_PASSWORD)
    
    def send_email(self, recipients: List[str], subject: str, body: str, is_html: bool = False):
        """Send email notification"""
        if not self.smtp_configured:
            logger.warning("SMTP not configured, skipping email notification")
            return False
        
        try:
            msg = MIMEMultipart()
            msg['From'] = FROM_EMAIL
            msg['To'] = ', '.join(recipients)
            msg['Subject'] = subject
            
            content_type = 'html' if is_html else 'plain'
            msg.attach(MIMEText(body, content_type))
            
            with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
                if SMTP_USE_TLS:
                    server.starttls()
                if SMTP_USERNAME and SMTP_PASSWORD:
                    server.login(SMTP_USERNAME, SMTP_PASSWORD)
                server.send_message(msg)
            
            logger.info(f"Email sent to {recipients}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to send email: {e}")
            return False
    
    def format_alert_email(self, alert: Alert, rule: AlertRule) -> tuple[str, str]:
        """Format alert email content"""
        subject = f"[{alert.severity.upper()}] Log Analyzer Alert: {alert.rule_name}"
        
        body = f"""
        <html>
        <body>
            <h2 style="color: {'#d32f2f' if alert.severity == 'critical' else '#f57c00' if alert.severity == 'high' else '#1976d2'};">
                Log Analyzer Alert
            </h2>
            
            <table style="border-collapse: collapse; width: 100%;">
                <tr>
                    <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Alert Rule:</td>
                    <td style="border: 1px solid #ddd; padding: 8px;">{alert.rule_name}</td>
                </tr>
                <tr>
                    <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Description:</td>
                    <td style="border: 1px solid #ddd; padding: 8px;">{rule.description}</td>
                </tr>
                <tr>
                    <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Severity:</td>
                    <td style="border: 1px solid #ddd; padding: 8px; text-transform: uppercase;">{alert.severity}</td>
                </tr>
                <tr>
                    <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Triggered Value:</td>
                    <td style="border: 1px solid #ddd; padding: 8px;">{alert.value}</td>
                </tr>
                <tr>
                    <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Threshold:</td>
                    <td style="border: 1px solid #ddd; padding: 8px;">{alert.threshold}</td>
                </tr>
                <tr>
                    <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Time:</td>
                    <td style="border: 1px solid #ddd; padding: 8px;">{alert.timestamp.strftime('%Y-%m-%d %H:%M:%S UTC')}</td>
                </tr>
                <tr>
                    <td style="border: 1px solid #ddd; padding: 8px; font-weight: bold;">Message:</td>
                    <td style="border: 1px solid #ddd; padding: 8px;">{alert.message}</td>
                </tr>
            </table>
            
            <p style="margin-top: 20px;">
                <a href="http://localhost:3000" style="background-color: #1976d2; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">
                    View in Log Analyzer
                </a>
            </p>
            
            <p style="color: #666; font-size: 12px; margin-top: 20px;">
                This alert was generated by the Log Analyzer system at {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}
            </p>
        </body>
        </html>
        """
        
        return subject, body

class AlertManager:
    def __init__(self):
        self.rules: Dict[str, AlertRule] = {}
        self.alerts: Dict[str, Alert] = {}
        self.notification = AlertNotification()
        self.running = False
        self.check_interval = 60  # seconds
        self._ensure_index_templates()
    
    def _ensure_index_templates(self):
        """Ensure alert index templates exist"""
        try:
            # Alert rules template
            rules_template = {
                "index_patterns": ["alert-rules*"],
                "template": {
                    "mappings": {
                        "properties": {
                            "id": {"type": "keyword"},
                            "name": {"type": "text"},
                            "description": {"type": "text"},
                            "query": {"type": "text"},
                            "condition": {"type": "keyword"},
                            "threshold": {"type": "float"},
                            "time_window": {"type": "integer"},
                            "severity": {"type": "keyword"},
                            "enabled": {"type": "boolean"},
                            "email_recipients": {"type": "keyword"},
                            "created_by": {"type": "keyword"},
                            "created_at": {"type": "date"},
                            "last_triggered": {"type": "date"},
                            "trigger_count": {"type": "integer"}
                        }
                    }
                }
            }
            
            # Alerts template
            alerts_template = {
                "index_patterns": ["alerts*"],
                "template": {
                    "mappings": {
                        "properties": {
                            "id": {"type": "keyword"},
                            "rule_id": {"type": "keyword"},
                            "rule_name": {"type": "keyword"},
                            "message": {"type": "text"},
                            "severity": {"type": "keyword"},
                            "value": {"type": "float"},
                            "threshold": {"type": "float"},
                            "timestamp": {"type": "date"},
                            "acknowledged": {"type": "boolean"},
                            "acknowledged_by": {"type": "keyword"},
                            "acknowledged_at": {"type": "date"}
                        }
                    }
                }
            }
            
            es_client.indices.put_index_template(name="alert-rules-template", body=rules_template)
            es_client.indices.put_index_template(name="alerts-template", body=alerts_template)
            
        except Exception as e:
            logger.error(f"Failed to create alert templates: {e}")
    
    def create_rule(self, rule_data: AlertRuleCreate, created_by: str) -> AlertRule:
        """Create a new alert rule"""
        import secrets
        
        rule_id = secrets.token_urlsafe(16)
        rule = AlertRule(
            id=rule_id,
            name=rule_data.name,
            description=rule_data.description,
            query=rule_data.query,
            condition=rule_data.condition,
            threshold=rule_data.threshold,
            time_window=rule_data.time_window,
            severity=rule_data.severity,
            email_recipients=rule_data.email_recipients,
            created_by=created_by,
            created_at=datetime.utcnow()
        )
        
        # Store in memory and Elasticsearch
        self.rules[rule_id] = rule
        self._save_rule_to_es(rule)
        
        return rule
    
    def _save_rule_to_es(self, rule: AlertRule):
        """Save alert rule to Elasticsearch"""
        try:
            doc = rule.dict()
            doc["created_at"] = doc["created_at"].isoformat()
            if doc["last_triggered"]:
                doc["last_triggered"] = doc["last_triggered"].isoformat()
            
            es_client.index(index="alert-rules", id=rule.id, document=doc)
        except Exception as e:
            logger.error(f"Failed to save alert rule: {e}")
    
    def get_rules(self) -> List[AlertRule]:
        """Get all alert rules"""
        return list(self.rules.values())
    
    def get_rule(self, rule_id: str) -> Optional[AlertRule]:
        """Get alert rule by ID"""
        return self.rules.get(rule_id)
    
    def update_rule(self, rule_id: str, updates: dict) -> bool:
        """Update an alert rule"""
        if rule_id not in self.rules:
            return False
        
        rule = self.rules[rule_id]
        for key, value in updates.items():
            if hasattr(rule, key):
                setattr(rule, key, value)
        
        self._save_rule_to_es(rule)
        return True
    
    def delete_rule(self, rule_id: str) -> bool:
        """Delete an alert rule"""
        if rule_id not in self.rules:
            return False
        
        del self.rules[rule_id]
        
        try:
            es_client.delete(index="alert-rules", id=rule_id)
        except Exception as e:
            logger.error(f"Failed to delete rule from ES: {e}")
        
        return True
    
    def check_rules(self):
        """Check all enabled rules and trigger alerts"""
        for rule in self.rules.values():
            if not rule.enabled:
                continue
            
            try:
                self._check_rule(rule)
            except Exception as e:
                logger.error(f"Error checking rule {rule.name}: {e}")
    
    def _check_rule(self, rule: AlertRule):
        """Check a single rule and trigger alert if conditions are met"""
        # Build query for the time window
        end_time = datetime.utcnow()
        start_time = end_time - timedelta(minutes=rule.time_window)
        
        # Execute the rule query
        query = {
            "bool": {
                "must": [
                    {"range": {"timestamp": {
                        "gte": start_time.isoformat(),
                        "lte": end_time.isoformat()
                    }}}
                ]
            }
        }
        
        # Add custom query if provided
        if rule.query.strip():
            if rule.query.startswith("{"):
                # JSON query
                import json
                custom_query = json.loads(rule.query)
                query["bool"]["must"].append(custom_query)
            else:
                # Simple text search
                query["bool"]["must"].append({
                    "multi_match": {
                        "query": rule.query,
                        "fields": ["message", "details.*"]
                    }
                })
        
        try:
            response = es_client.search(
                index="logs-analyzer",
                query=query,
                size=0  # We only need the count
            )
            
            count = response["hits"]["total"]["value"]
            
            # Check if threshold is exceeded
            triggered = False
            if rule.condition == "count":
                triggered = count > rule.threshold
            elif rule.condition == "rate":
                rate = count / rule.time_window  # per minute
                triggered = rate > rule.threshold
            
            if triggered:
                self._trigger_alert(rule, count)
                
        except Exception as e:
            logger.error(f"Error executing rule query: {e}")
    
    def _trigger_alert(self, rule: AlertRule, value: float):
        """Trigger an alert"""
        import secrets
        
        alert_id = secrets.token_urlsafe(16)
        alert = Alert(
            id=alert_id,
            rule_id=rule.id,
            rule_name=rule.name,
            message=f"Alert triggered: {rule.name} - Value: {value}, Threshold: {rule.threshold}",
            severity=rule.severity,
            value=value,
            threshold=rule.threshold,
            timestamp=datetime.utcnow()
        )
        
        # Store alert
        self.alerts[alert_id] = alert
        self._save_alert_to_es(alert)
        
        # Update rule statistics
        rule.last_triggered = datetime.utcnow()
        rule.trigger_count += 1
        self._save_rule_to_es(rule)
        
        # Send notifications
        if rule.email_recipients:
            subject, body = self.notification.format_alert_email(alert, rule)
            self.notification.send_email(rule.email_recipients, subject, body, is_html=True)
        
        # Broadcast real-time alert notification
        try:
            import asyncio
            from .websockets import manager
            
            alert_data = {
                "id": alert_id,
                "rule_name": rule.name,
                "message": alert.message,
                "severity": alert.severity,
                "value": value,
                "threshold": rule.threshold,
                "timestamp": alert.timestamp.isoformat()
            }
            
            # Schedule the WebSocket broadcast
            loop = asyncio.get_event_loop()
            loop.create_task(manager.broadcast_alert(alert_data))
        except Exception as e:
            logger.error(f"Failed to broadcast alert via WebSocket: {str(e)}")
        
        logger.info(f"Alert triggered: {rule.name} (ID: {alert_id})")
    
    def _save_alert_to_es(self, alert: Alert):
        """Save alert to Elasticsearch"""
        try:
            doc = alert.dict()
            doc["timestamp"] = doc["timestamp"].isoformat()
            if doc["acknowledged_at"]:
                doc["acknowledged_at"] = doc["acknowledged_at"].isoformat()
            
            es_client.index(index="alerts", id=alert.id, document=doc)
        except Exception as e:
            logger.error(f"Failed to save alert: {e}")
    
    def get_alerts(self, 
                   acknowledged: Optional[bool] = None,
                   severity: Optional[str] = None,
                   start_time: Optional[datetime] = None,
                   end_time: Optional[datetime] = None,
                   size: int = 100,
                   from_: int = 0) -> Dict[str, Any]:
        """Get alerts with filtering"""
        query = {"bool": {"must": []}}
        
        if acknowledged is not None:
            query["bool"]["must"].append({"term": {"acknowledged": acknowledged}})
        
        if severity:
            query["bool"]["must"].append({"term": {"severity": severity}})
        
        if start_time or end_time:
            time_range = {}
            if start_time:
                time_range["gte"] = start_time.isoformat()
            if end_time:
                time_range["lte"] = end_time.isoformat()
            query["bool"]["must"].append({"range": {"timestamp": time_range}})
        
        try:
            response = es_client.search(
                index="alerts",
                query=query,
                size=size,
                from_=from_,
                sort=[{"timestamp": {"order": "desc"}}]
            )
            
            alerts = [hit["_source"] for hit in response["hits"]["hits"]]
            total = response["hits"]["total"]["value"]
            
            return {"alerts": alerts, "total": total}
            
        except Exception as e:
            logger.error(f"Failed to get alerts: {e}")
            return {"alerts": [], "total": 0}
    
    def acknowledge_alert(self, alert_id: str, acknowledged_by: str) -> bool:
        """Acknowledge an alert"""
        if alert_id in self.alerts:
            alert = self.alerts[alert_id]
            alert.acknowledged = True
            alert.acknowledged_by = acknowledged_by
            alert.acknowledged_at = datetime.utcnow()
            self._save_alert_to_es(alert)
            return True
        return False
    
    def start_monitoring(self):
        """Start the alert monitoring thread"""
        if self.running:
            return
        
        self.running = True
        
        def monitor_loop():
            while self.running:
                try:
                    self.check_rules()
                except Exception as e:
                    logger.error(f"Error in alert monitoring: {e}")
                time.sleep(self.check_interval)
        
        thread = Thread(target=monitor_loop, daemon=True)
        thread.start()
        logger.info("Alert monitoring started")
    
    def stop_monitoring(self):
        """Stop the alert monitoring"""
        self.running = False
        logger.info("Alert monitoring stopped")

# Global alert manager instance
alert_manager = AlertManager()