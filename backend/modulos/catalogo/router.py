"""Router del módulo catálogo: tipos de documento y campos."""

import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.db import get_db
from backend.modulos.catalogo import models, schemas

router = APIRouter(prefix="/catalogo", tags=["catalogo"])


@router.get("/tipos", response_model=List[schemas.DocumentTypeOut])
def list_tipos(db: Session = Depends(get_db)):
    rows = db.query(models.DocumentType).order_by(models.DocumentType.name).all()
    return [
        schemas.DocumentTypeOut(
            id=r.id,
            name=r.name,
            description=r.description or "",
            field_count=len(r.fields),
        )
        for r in rows
    ]


@router.get("/tipos/{type_id}", response_model=schemas.DocumentTypeDetail)
def get_tipo(type_id: str, db: Session = Depends(get_db)):
    row = db.query(models.DocumentType).filter(models.DocumentType.id == type_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Tipo de documento no encontrado")
    return schemas.DocumentTypeDetail(
        id=row.id,
        name=row.name,
        description=row.description or "",
        field_count=len(row.fields),
        fields=[
            schemas.DocumentFieldOut(
                id=f.id,
                document_type_id=f.document_type_id,
                name=f.name,
                description=f.description or "",
                data_type=f.data_type,
                required=f.required,
            )
            for f in sorted(row.fields, key=lambda x: x.sort_order)
        ],
    )


@router.post("/tipos", response_model=schemas.DocumentTypeOut, status_code=status.HTTP_201_CREATED)
def create_tipo(payload: schemas.DocumentTypeCreate, db: Session = Depends(get_db)):
    row = models.DocumentType(
        id=str(uuid.uuid4()),
        name=payload.name.strip(),
        description=(payload.description or "").strip(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return schemas.DocumentTypeOut(id=row.id, name=row.name, description=row.description or "", field_count=0)


@router.patch("/tipos/{type_id}", response_model=schemas.DocumentTypeOut)
def update_tipo(type_id: str, payload: schemas.DocumentTypeUpdate, db: Session = Depends(get_db)):
    row = db.query(models.DocumentType).filter(models.DocumentType.id == type_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Tipo de documento no encontrado")
    if payload.name is not None:
        row.name = payload.name.strip()
    if payload.description is not None:
        row.description = payload.description.strip()
    db.commit()
    db.refresh(row)
    return schemas.DocumentTypeOut(
        id=row.id, name=row.name, description=row.description or "", field_count=len(row.fields)
    )


@router.delete("/tipos/{type_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tipo(type_id: str, db: Session = Depends(get_db)):
    row = db.query(models.DocumentType).filter(models.DocumentType.id == type_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Tipo de documento no encontrado")
    db.delete(row)
    db.commit()
    return None


@router.get("/campos", response_model=List[schemas.DocumentFieldOut])
def list_campos(document_type_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(models.DocumentField)
    if document_type_id:
        q = q.filter(models.DocumentField.document_type_id == document_type_id)
    rows = q.order_by(models.DocumentField.sort_order, models.DocumentField.name).all()
    return [
        schemas.DocumentFieldOut(
            id=r.id,
            document_type_id=r.document_type_id,
            name=r.name,
            description=r.description or "",
            data_type=r.data_type,
            required=r.required,
        )
        for r in rows
    ]


@router.post("/campos", response_model=schemas.DocumentFieldOut, status_code=status.HTTP_201_CREATED)
def create_campo(payload: schemas.DocumentFieldCreate, db: Session = Depends(get_db)):
    tipo = db.query(models.DocumentType).filter(models.DocumentType.id == payload.document_type_id).first()
    if not tipo:
        raise HTTPException(status_code=404, detail="Tipo de documento no encontrado")
    row = models.DocumentField(
        id=str(uuid.uuid4()),
        document_type_id=payload.document_type_id,
        name=payload.name.strip(),
        description=(payload.description or "").strip(),
        data_type=payload.data_type or "Texto",
        required=payload.required,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return schemas.DocumentFieldOut(
        id=row.id,
        document_type_id=row.document_type_id,
        name=row.name,
        description=row.description or "",
        data_type=row.data_type,
        required=row.required,
    )


@router.patch("/campos/{field_id}", response_model=schemas.DocumentFieldOut)
def update_campo(field_id: str, payload: schemas.DocumentFieldUpdate, db: Session = Depends(get_db)):
    row = db.query(models.DocumentField).filter(models.DocumentField.id == field_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Campo no encontrado")
    if payload.document_type_id is not None:
        tipo = db.query(models.DocumentType).filter(models.DocumentType.id == payload.document_type_id).first()
        if not tipo:
            raise HTTPException(status_code=404, detail="Tipo de documento no encontrado")
        row.document_type_id = payload.document_type_id
    if payload.name is not None:
        row.name = payload.name.strip()
    if payload.description is not None:
        row.description = payload.description.strip()
    if payload.data_type is not None:
        row.data_type = payload.data_type
    if payload.required is not None:
        row.required = payload.required
    db.commit()
    db.refresh(row)
    return schemas.DocumentFieldOut(
        id=row.id,
        document_type_id=row.document_type_id,
        name=row.name,
        description=row.description or "",
        data_type=row.data_type,
        required=row.required,
    )


@router.delete("/campos/{field_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_campo(field_id: str, db: Session = Depends(get_db)):
    row = db.query(models.DocumentField).filter(models.DocumentField.id == field_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Campo no encontrado")
    db.delete(row)
    db.commit()
    return None
