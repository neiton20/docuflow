from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.app.db import get_db
from backend.app.models import Client, User
from backend.app.schemas import ClientIn, ClientOut
from backend.app.security import get_current_user, get_membership

router = APIRouter(prefix="/clients", tags=["Clientes"])

@router.get("", response_model=list[ClientOut])
def list_clients(db: Session = Depends(get_db), membership=Depends(get_membership)):
    return db.query(Client).filter(Client.organization_id == membership.organization_id).order_by(Client.created_at.desc()).all()

@router.post("", response_model=ClientOut, status_code=201)
def create_client(payload: ClientIn, db: Session = Depends(get_db), membership=Depends(get_membership)):
    client = Client(**payload.model_dump(), organization_id=membership.organization_id)
    db.add(client); db.commit(); db.refresh(client)
    return client

@router.get("/{client_id}", response_model=ClientOut)
def get_client(client_id: int, db: Session = Depends(get_db), membership=Depends(get_membership)):
    client = db.query(Client).filter(Client.id == client_id, Client.organization_id == membership.organization_id).first()
    if not client: raise HTTPException(status_code=404, detail="Cliente no encontrado")
    return client

@router.delete("/{client_id}", status_code=204)
def delete_client(client_id: int, db: Session = Depends(get_db), membership=Depends(get_membership)):
    client = db.query(Client).filter(Client.id == client_id, Client.organization_id == membership.organization_id).first()
    if not client: raise HTTPException(status_code=404, detail="Cliente no encontrado")
    db.delete(client); db.commit()
