import os
import hashlib
import secrets
from typing import Optional
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
import base64

# Security configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ENCRYPTION_KEY = os.getenv("ENCRYPTION_KEY", Fernet.generate_key().decode())
CIPHER_SUITE = Fernet(ENCRYPTION_KEY.encode())

class SecurityManager:
    """Security manager for encryption, hashing, and security features"""
    
    @staticmethod
    def hash_password(password: str) -> str:
        """Hash password using PBKDF2 with salt"""
        salt = secrets.token_hex(16)
        kdf = PBKDF2HMAC(
            algorithm=hashes.SHA256(),
            length=32,
            salt=salt.encode(),
            iterations=100000,
        )
        key = base64.urlsafe_b64encode(kdf.derive(password.encode()))
        return f"{salt}${key.decode()}"
    
    @staticmethod
    def verify_password(password: str, hashed: str) -> bool:
        """Verify password against hash"""
        try:
            salt, key = hashed.split('$', 1)
            kdf = PBKDF2HMAC(
                algorithm=hashes.SHA256(),
                length=32,
                salt=salt.encode(),
                iterations=100000,
            )
            test_key = base64.urlsafe_b64encode(kdf.derive(password.encode()))
            return secrets.compare_digest(key, test_key.decode())
        except Exception:
            return False
    
    @staticmethod
    def encrypt_data(data: str) -> str:
        """Encrypt sensitive data"""
        return CIPHER_SUITE.encrypt(data.encode()).decode()
    
    @staticmethod
    def decrypt_data(encrypted_data: str) -> str:
        """Decrypt sensitive data"""
        return CIPHER_SUITE.decrypt(encrypted_data.encode()).decode()
    
    @staticmethod
    def generate_secure_token() -> str:
        """Generate secure random token"""
        return secrets.token_urlsafe(32)
    
    @staticmethod
    def validate_password_strength(password: str) -> dict:
        """Validate password strength according to OWASP guidelines"""
        errors = []
        
        if len(password) < 8:
            errors.append("Password must be at least 8 characters long")
        
        if not any(c.isupper() for c in password):
            errors.append("Password must contain at least one uppercase letter")
        
        if not any(c.islower() for c in password):
            errors.append("Password must contain at least one lowercase letter")
        
        if not any(c.isdigit() for c in password):
            errors.append("Password must contain at least one number")
        
        if not any(c in "!@#$%^&*()_+-=[]{}|;:,.<>?" for c in password):
            errors.append("Password must contain at least one special character")
        
        return {
            "valid": len(errors) == 0,
            "errors": errors,
            "strength": "strong" if len(errors) == 0 else "weak"
        }

# OWASP Security Headers
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "X-XSS-Protection": "1; mode=block",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "geolocation=(), microphone=(), camera=()"
}

# Rate limiting configuration
RATE_LIMIT_CONFIG = {
    "default": {"requests": 100, "window": 60},  # 100 requests per minute
    "auth": {"requests": 5, "window": 60},       # 5 login attempts per minute
    "search": {"requests": 50, "window": 60},    # 50 searches per minute
    "ingestion": {"requests": 1000, "window": 60} # 1000 logs per minute
}

# Input validation patterns
VALIDATION_PATTERNS = {
    "username": r"^[a-zA-Z0-9_-]{3,20}$",
    "email": r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$",
    "ip_address": r"^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$",
    "log_level": r"^(DEBUG|INFO|WARNING|ERROR|CRITICAL)$"
}

# Security middleware functions
def add_security_headers(response):
    """Add security headers to response"""
    for header, value in SECURITY_HEADERS.items():
        response.headers[header] = value
    return response

def sanitize_input(data: str) -> str:
    """Sanitize user input to prevent XSS"""
    import html
    return html.escape(data.strip())

def validate_input(data: str, pattern: str) -> bool:
    """Validate input against pattern"""
    import re
    return bool(re.match(pattern, data))

# TLS/SSL Configuration
TLS_CONFIG = {
    "certfile": os.getenv("SSL_CERT_FILE", None),
    "keyfile": os.getenv("SSL_KEY_FILE", None),
    "ca_certs": os.getenv("SSL_CA_FILE", None),
    "cert_reqs": 2,  # CERT_REQUIRED
    "ssl_version": "TLSv1.2"
} 