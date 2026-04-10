from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
from models.database import get_db, Shop
import os

router = APIRouter()
security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
SECRET_KEY = os.getenv("SECRET_KEY", "shopai-secret-change-in-production-2024")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7

class RegisterRequest(BaseModel):
    shop_name: str
    owner_name: str
    email: EmailStr
    password: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

def create_token(shop_id: int) -> str:
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": str(shop_id), "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)

def get_current_shop(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)) -> Shop:
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        shop_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid token")
    shop = db.query(Shop).filter(Shop.id == shop_id).first()
    if not shop:
        raise HTTPException(status_code=401, detail="Shop not found")
    return shop

@router.post("/register")
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(Shop).filter(Shop.email == data.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    shop = Shop(
        name=data.shop_name,
        owner_name=data.owner_name,
        email=data.email,
        hashed_password=pwd_context.hash(data.password),
        plan="starter"
    )
    db.add(shop)
    db.commit()
    db.refresh(shop)
    return {"token": create_token(shop.id), "shop": {"id": shop.id, "name": shop.name, "plan": shop.plan}}

@router.post("/login")
def login(data: LoginRequest, db: Session = Depends(get_db)):
    shop = db.query(Shop).filter(Shop.email == data.email).first()
    if not shop or not pwd_context.verify(data.password, shop.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {"token": create_token(shop.id), "shop": {"id": shop.id, "name": shop.name, "plan": shop.plan}}

@router.get("/me")
def me(current_shop: Shop = Depends(get_current_shop)):
    return {"id": current_shop.id, "name": current_shop.name, "email": current_shop.email, "plan": current_shop.plan, "owner_name": current_shop.owner_name}
