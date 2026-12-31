import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from backend.app.core.config import settings
from backend.app.db import get_db
from backend.app.models import Case, StoredFile
from backend.app.security import get_membership

router = APIRouter(tags=["Archivos"])
ALLOWED = {".pdf", ".docx", ".xlsx", ".jpg", ".jpeg", ".png", ".txt"}

@router.post("/cases/{case_id}/files", status_code=201)
async def upload_file(case_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), membership=Depends(get_membership)):
    case = db.query(Case).filter(Case.id == case_id, Case.organization_id == membership.organization_id).first()
    if not case: raise HTTPException(status_code=404, detail="Expediente no encontrado")
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED: raise HTTPException(status_code=415, detail="Formato no permitido")
    data = await file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_upload_mb * 1024 * 1024: raise HTTPException(status_code=413, detail="Archivo demasiado grande")
    stored_name = f"{uuid.uuid4().hex}{suffix}"
    destination = settings.storage_dir / stored_name
    destination.write_bytes(data)
    record = StoredFile(organization_id=membership.organization_id, case_id=case.id, original_name=Path(file.filename or "archivo").name, stored_name=stored_name, content_type=file.content_type or "application/octet-stream", size=len(data))
    db.add(record); db.commit(); db.refresh(record)
    return {"id": record.id, "name": record.original_name, "size": record.size, "content_type": record.content_type, "created_at": record.created_at}

@router.get("/cases/{case_id}/files")
def list_files(case_id: int, db: Session = Depends(get_db), membership=Depends(get_membership)):
    case = db.query(Case).filter(Case.id == case_id, Case.organization_id == membership.organization_id).first()
    if not case: raise HTTPException(status_code=404, detail="Expediente no encontrado")
    return [{"id": f.id, "name": f.original_name, "size": f.size, "content_type": f.content_type, "created_at": f.created_at} for f in case.files]

@router.get("/files/{file_id}/download")
def download_file(file_id: int, db: Session = Depends(get_db), membership=Depends(get_membership)):
    record = db.query(StoredFile).filter(StoredFile.id == file_id, StoredFile.organization_id == membership.organization_id).first()
    if not record: raise HTTPException(status_code=404, detail="Archivo no encontrado")
    path = settings.storage_dir / record.stored_name
    if not path.is_file(): raise HTTPException(status_code=404, detail="El archivo no está disponible en el almacenamiento")
    return FileResponse(path, filename=record.original_name, media_type=record.content_type)
