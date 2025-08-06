import re
import csv
import json
from datetime import datetime
from typing import Dict, Any, List, Optional
from io import StringIO

class LogParser:
    """Universal log parser supporting multiple formats"""
    
    @staticmethod
    def parse_json_log(log_line: str) -> Dict[str, Any]:
        """Parse JSON formatted log"""
        try:
            data = json.loads(log_line)
            return {
                "timestamp": data.get("timestamp", datetime.utcnow().isoformat()),
                "level": data.get("level", "INFO"),
                "source": data.get("source", "application"),
                "message": data.get("message", ""),
                "host": data.get("host", ""),
                "service": data.get("service", ""),
                "details": data.get("details", {})
            }
        except json.JSONDecodeError:
            return LogParser.parse_plain_text(log_line)
    
    @staticmethod
    def parse_csv_log(log_line: str, headers: Optional[List[str]] = None) -> Dict[str, Any]:
        """Parse CSV formatted log"""
        try:
            # Use provided headers or try to detect from first line
            if headers:
                reader = csv.DictReader(StringIO(log_line), fieldnames=headers)
            else:
                reader = csv.DictReader(StringIO(log_line))
            
            row = next(reader)
            
            # Map common CSV fields to our schema
            return {
                "timestamp": row.get("timestamp", row.get("time", row.get("date", datetime.utcnow().isoformat()))),
                "level": row.get("level", row.get("severity", "INFO")),
                "source": row.get("source", row.get("service", "application")),
                "message": row.get("message", row.get("msg", "")),
                "host": row.get("host", row.get("hostname", "")),
                "service": row.get("service", row.get("app", "")),
                "details": {k: v for k, v in row.items() if k not in ["timestamp", "level", "source", "message", "host", "service"]}
            }
        except Exception:
            return LogParser.parse_plain_text(log_line)
    
    @staticmethod
    def parse_key_value_log(log_line: str) -> Dict[str, Any]:
        """Parse key=value formatted log"""
        try:
            # Common patterns: key=value, key="value", key='value'
            pattern = r'(\w+)=(?:"([^"]*)"|\'([^\']*)\'|(\S+))'
            matches = re.findall(pattern, log_line)
            
            data = {}
            for match in matches:
                key = match[0]
                value = next((v for v in match[1:] if v), "")
                data[key] = value
            
            return {
                "timestamp": data.get("timestamp", data.get("time", datetime.utcnow().isoformat())),
                "level": data.get("level", data.get("severity", "INFO")),
                "source": data.get("source", data.get("service", "application")),
                "message": data.get("message", data.get("msg", "")),
                "host": data.get("host", data.get("hostname", "")),
                "service": data.get("service", data.get("app", "")),
                "details": {k: v for k, v in data.items() if k not in ["timestamp", "level", "source", "message", "host", "service"]}
            }
        except Exception:
            return LogParser.parse_plain_text(log_line)
    
    @staticmethod
    def parse_apache_log(log_line: str) -> Dict[str, Any]:
        """Parse Apache access log format"""
        try:
            # Common Apache log format: IP - - [timestamp] "method path version" status bytes
            pattern = r'^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+) (\S+)" (\d+) (\d+)'
            match = re.match(pattern, log_line)
            
            if match:
                ip, timestamp, method, path, version, status, bytes_sent = match.groups()
                
                # Parse timestamp
                try:
                    dt = datetime.strptime(timestamp, "%d/%b/%Y:%H:%M:%S %z")
                    timestamp = dt.isoformat()
                except:
                    timestamp = datetime.utcnow().isoformat()
                
                return {
                    "timestamp": timestamp,
                    "level": "INFO" if int(status) < 400 else "WARNING" if int(status) < 500 else "ERROR",
                    "source": "apache",
                    "message": f"{method} {path} - {status}",
                    "host": ip,
                    "service": "apache",
                    "details": {
                        "method": method,
                        "path": path,
                        "version": version,
                        "status_code": int(status),
                        "bytes_sent": int(bytes_sent),
                        "raw_line": log_line
                    }
                }
        except Exception:
            pass
        
        return LogParser.parse_plain_text(log_line)
    
    @staticmethod
    def parse_nginx_log(log_line: str) -> Dict[str, Any]:
        """Parse Nginx access log format"""
        try:
            # Common Nginx log format: IP - - [timestamp] "method path version" status bytes "referer" "user_agent"
            pattern = r'^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+) (\S+)" (\d+) (\d+) "([^"]*)" "([^"]*)"'
            match = re.match(pattern, log_line)
            
            if match:
                ip, timestamp, method, path, version, status, bytes_sent, referer, user_agent = match.groups()
                
                # Parse timestamp
                try:
                    dt = datetime.strptime(timestamp, "%d/%b/%Y:%H:%M:%S %z")
                    timestamp = dt.isoformat()
                except:
                    timestamp = datetime.utcnow().isoformat()
                
                return {
                    "timestamp": timestamp,
                    "level": "INFO" if int(status) < 400 else "WARNING" if int(status) < 500 else "ERROR",
                    "source": "nginx",
                    "message": f"{method} {path} - {status}",
                    "host": ip,
                    "service": "nginx",
                    "details": {
                        "method": method,
                        "path": path,
                        "version": version,
                        "status_code": int(status),
                        "bytes_sent": int(bytes_sent),
                        "referer": referer,
                        "user_agent": user_agent,
                        "raw_line": log_line
                    }
                }
        except Exception:
            pass
        
        return LogParser.parse_plain_text(log_line)
    
    @staticmethod
    def parse_plain_text(log_line: str) -> Dict[str, Any]:
        """Parse plain text log with basic pattern matching"""
        try:
            # Try to extract timestamp and level from common patterns
            timestamp = datetime.utcnow().isoformat()
            level = "INFO"
            message = log_line.strip()
            
            # Look for timestamp patterns
            timestamp_patterns = [
                r'(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)',
                r'(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})',
                r'(\d{2}/\d{2}/\d{4} \d{2}:\d{2}:\d{2})'
            ]
            
            for pattern in timestamp_patterns:
                match = re.search(pattern, log_line)
                if match:
                    timestamp = match.group(1)
                    break
            
            # Look for log level patterns
            level_patterns = [
                r'\b(DEBUG|INFO|WARNING|ERROR|CRITICAL|FATAL)\b',
                r'\b(debug|info|warn|error|critical|fatal)\b'
            ]
            
            for pattern in level_patterns:
                match = re.search(pattern, log_line, re.IGNORECASE)
                if match:
                    level = match.group(1).upper()
                    break
            
            return {
                "timestamp": timestamp,
                "level": level,
                "source": "application",
                "message": message,
                "host": "",
                "service": "",
                "details": {"raw_line": log_line}
            }
        except Exception:
            # Fallback to basic parsing
            return {
                "timestamp": datetime.utcnow().isoformat(),
                "level": "INFO",
                "source": "application",
                "message": log_line.strip(),
                "host": "",
                "service": "",
                "details": {"raw_line": log_line}
            }
    
    @staticmethod
    def auto_detect_and_parse(log_line: str) -> Dict[str, Any]:
        """Auto-detect log format and parse accordingly"""
        log_line = log_line.strip()
        
        # Try JSON first
        if log_line.startswith('{') and log_line.endswith('}'):
            return LogParser.parse_json_log(log_line)
        
        # Try CSV (look for commas and quotes)
        if ',' in log_line and ('"' in log_line or "'" in log_line):
            return LogParser.parse_csv_log(log_line)
        
        # Try key=value format
        if '=' in log_line and re.search(r'\w+=\S+', log_line):
            return LogParser.parse_key_value_log(log_line)
        
        # Try Apache log format
        if re.match(r'^\d+\.\d+\.\d+\.\d+', log_line) and '[' in log_line and ']' in log_line:
            return LogParser.parse_apache_log(log_line)
        
        # Try Nginx log format
        if re.match(r'^\d+\.\d+\.\d+\.\d+', log_line) and ('GET' in log_line or 'POST' in log_line):
            return LogParser.parse_nginx_log(log_line)
        
        # Fallback to plain text
        return LogParser.parse_plain_text(log_line)

class LogFormatDetector:
    """Detect log format from sample data"""
    
    @staticmethod
    def detect_format(sample_lines: List[str]) -> str:
        """Detect log format from sample lines"""
        if not sample_lines:
            return "plain_text"
        
        json_count = 0
        csv_count = 0
        kv_count = 0
        apache_count = 0
        nginx_count = 0
        
        for line in sample_lines[:10]:  # Check first 10 lines
            line = line.strip()
            
            # Check JSON
            if line.startswith('{') and line.endswith('}'):
                try:
                    json.loads(line)
                    json_count += 1
                except:
                    pass
            
            # Check CSV
            if ',' in line and ('"' in line or "'" in line):
                csv_count += 1
            
            # Check key=value
            if '=' in line and re.search(r'\w+=\S+', line):
                kv_count += 1
            
            # Check Apache
            if re.match(r'^\d+\.\d+\.\d+\.\d+', line) and '[' in line and ']' in line:
                apache_count += 1
            
            # Check Nginx
            if re.match(r'^\d+\.\d+\.\d+\.\d+', line) and ('GET' in line or 'POST' in line):
                nginx_count += 1
        
        # Return the most common format
        counts = {
            "json": json_count,
            "csv": csv_count,
            "key_value": kv_count,
            "apache": apache_count,
            "nginx": nginx_count
        }
        
        max_format = max(counts, key=counts.get)
        return max_format if counts[max_format] > 0 else "plain_text" 