from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.app.db import get_db
from backend.app.models import Case, Client
from backend.app.schemas import CaseIn
from backend.app.security import get_membership

router = APIRouter(prefix="/cases", tags=["Expedientes"])

def serialize(case):
    return {"id": case.id, "client_id": case.client_id, "title": case.title, "description": case.description, "status": case.status, "created_at": case.created_at, "client_name": case.client.name}

@router.get("")
def list_cases(db: Session = Depends(get_db), membership=Depends(get_membership)):
    rows = db.query(Case).filter(Case.organization_id == membership.organization_id).order_by(Case.created_at.desc()).all()
    return [serialize(row) for row in rows]

@router.post("", status_code=201)
def create_case(payload: CaseIn, db: Session = Depends(get_db), membership=Depends(get_membership)):
    client = db.query(Client).filter(Client.id == payload.client_id, Client.organization_id == membership.organization_id).first()
    if not client: raise HTTPException(status_code=404, detail="Cliente no encontrado")
    case = Case(**payload.model_dump(), organization_id=membership.organization_id)
    db.add(case); db.commit(); db.refresh(case)
    return serialize(case)

@router.patch("/{case_id}")
def update_case(case_id: int, status: str, db: Session = Depends(get_db), membership=Depends(get_membership)):
    if status not in {"open", "in_review", "completed", "archived"}:
        raise HTTPException(status_code=422, detail="Estado no válido")
    case = db.query(Case).filter(Case.id == case_id, Case.organization_id == membership.organization_id).first()
    if not case: raise HTTPException(status_code=404, detail="Expediente no encontrado")
    case.status = status; db.commit(); db.refresh(case)
    return serialize(case)
