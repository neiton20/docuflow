from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.app.db import get_db
from backend.app.models import User, Organization, Membership
from backend.app.schemas import RegisterIn, LoginIn, TokenOut
from backend.app.security import hash_password, verify_password, create_access_token, get_current_user

router = APIRouter(prefix="/auth", tags=["Autenticación"])

@router.post("/register", response_model=TokenOut, status_code=201)
def register(payload: RegisterIn, db: Session = Depends(get_db)):
    email = payload.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Ese correo ya está registrado")
    user = User(name=payload.name.strip(), email=email, password_hash=hash_password(payload.password))
    organization = Organization(name=payload.organization_name.strip())
    db.add_all([user, organization])
    db.flush()
    db.add(Membership(user_id=user.id, organization_id=organization.id, role="owner"))
    db.commit()
    return {"access_token": create_access_token(user.id), "user": {"id": user.id, "name": user.name, "email": user.email, "organization": organization.name}}

@router.post("/login", response_model=TokenOut)
def login(payload: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos")
    membership = db.query(Membership).filter(Membership.user_id == user.id).first()
    organization = db.query(Organization).filter(Organization.id == membership.organization_id).first() if membership else None
    return {"access_token": create_access_token(user.id), "user": {"id": user.id, "name": user.name, "email": user.email, "organization": organization.name if organization else ""}}

@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    membership = db.query(Membership).filter(Membership.user_id == user.id).first()
    organization = db.query(Organization).filter(Organization.id == membership.organization_id).first() if membership else None
    return {"id": user.id, "name": user.name, "email": user.email, "organization": organization.name if organization else ""}
