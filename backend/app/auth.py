import os
import jwt
from datetime import datetime, timedelta
from typing import Optional, Dict, Any
from passlib.context import CryptContext
from fastapi import HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
import hashlib
import secrets

# Configuration
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

class User(BaseModel):
    id: str
    username: str
    email: str
    role: str  # Administrator, Analyst, Viewer
    is_active: bool = True
    created_at: datetime
    last_login: Optional[datetime] = None

class UserCreate(BaseModel):
    username: str
    email: str
    password: str
    role: str = "Viewer"

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

class UserInDB(BaseModel):
    id: str
    username: str
    email: str
    hashed_password: str
    role: str
    is_active: bool
    created_at: datetime
    last_login: Optional[datetime]

# In-memory user store (replace with database in production)
users_db: Dict[str, UserInDB] = {}

def hash_password(password: str) -> str:
    """Hash a password for storing"""
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a password against its hash"""
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create JWT access token"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str) -> Dict[str, Any]:
    """Verify JWT token and return payload"""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication credentials",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return payload
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

def create_user(user_data: UserCreate) -> User:
    """Create a new user"""
    # Check if username already exists
    for existing_user in users_db.values():
        if existing_user.username == user_data.username:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username already registered"
            )
        if existing_user.email == user_data.email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )
    
    # Validate role
    valid_roles = ["Administrator", "Analyst", "Viewer"]
    if user_data.role not in valid_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Must be one of: {valid_roles}"
        )
    
    # Validate password strength
    if not is_strong_password(user_data.password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long and contain uppercase, lowercase, number, and special character"
        )
    
    user_id = secrets.token_urlsafe(16)
    hashed_password = hash_password(user_data.password)
    
    user_in_db = UserInDB(
        id=user_id,
        username=user_data.username,
        email=user_data.email,
        hashed_password=hashed_password,
        role=user_data.role,
        is_active=True,
        created_at=datetime.utcnow(),
        last_login=None
    )
    
    users_db[user_id] = user_in_db
    
    return User(
        id=user_id,
        username=user_data.username,
        email=user_data.email,
        role=user_data.role,
        is_active=True,
        created_at=user_in_db.created_at
    )

def authenticate_user(username: str, password: str) -> Optional[UserInDB]:
    """Authenticate user credentials"""
    for user in users_db.values():
        if user.username == username and user.is_active:
            if verify_password(password, user.hashed_password):
                # Update last login
                user.last_login = datetime.utcnow()
                return user
    return None

def get_user_by_id(user_id: str) -> Optional[UserInDB]:
    """Get user by ID"""
    return users_db.get(user_id)

def get_user_by_username(username: str) -> Optional[UserInDB]:
    """Get user by username"""
    for user in users_db.values():
        if user.username == username:
            return user
    return None

def is_strong_password(password: str) -> bool:
    """Check if password meets strength requirements"""
    if len(password) < 8:
        return False
    
    has_upper = any(c.isupper() for c in password)
    has_lower = any(c.islower() for c in password)
    has_digit = any(c.isdigit() for c in password)
    has_special = any(c in "!@#$%^&*()_+-=[]{}|;:,.<>?" for c in password)
    
    return has_upper and has_lower and has_digit and has_special

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> User:
    """Get current authenticated user"""
    token = credentials.credentials
    payload = verify_token(token)
    username = payload.get("sub")
    
    user = get_user_by_username(username)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive"
        )
    
    return User(
        id=user.id,
        username=user.username,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        last_login=user.last_login
    )

def require_role(allowed_roles: list):
    """Decorator to require specific roles"""
    def role_checker(current_user: User = Depends(get_current_user)):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Insufficient permissions. Required role: {allowed_roles}"
            )
        return current_user
    return role_checker

# Role-based permission checks
def require_admin(current_user: User = Depends(get_current_user)):
    """Require Administrator role"""
    return require_role(["Administrator"])(current_user)

def require_admin_or_analyst(current_user: User = Depends(get_current_user)):
    """Require Administrator or Analyst role"""
    return require_role(["Administrator", "Analyst"])(current_user)

def require_any_role(current_user: User = Depends(get_current_user)):
    """Any authenticated user"""
    return current_user

# Initialize default admin user
def init_default_users():
    """Initialize default users if none exist"""
    if not users_db:
        # Create default admin user
        admin_user = UserCreate(
            username="admin",
            email="admin@loganalyzer.com",
            password="Admin123!",
            role="Administrator"
        )
        create_user(admin_user)
        
        # Create default analyst user
        analyst_user = UserCreate(
            username="analyst",
            email="analyst@loganalyzer.com", 
            password="Analyst123!",
            role="Analyst"
        )
        create_user(analyst_user)
        
        # Create default viewer user
        viewer_user = UserCreate(
            username="viewer",
            email="viewer@loganalyzer.com",
            password="Viewer123!",
            role="Viewer"
        )
        create_user(viewer_user)