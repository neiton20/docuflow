from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend.app.db import get_db
from backend.app.security import get_membership
from backend.app.core.config import settings
from backend.modulos.plantillas.models import DocumentTemplate, TemplateField, TemplateSubmission
from backend.modulos.plantillas.schemas import TemplateFieldCreate, TemplateFieldUpdate, TemplateGenerateIn
from backend.modulos.plantillas.services import (
    create_field,
    create_template,
    generate_document,
    get_submission_for_organization,
    get_template_for_organization,
    inspect_docx,
    load_template_bytes,
    safe_storage_path,
    serialize_field,
    serialize_template,
)

router = APIRouter(prefix="/templates", tags=["Plantillas DOCX"])


@router.get("")
def list_templates(db: Session = Depends(get_db), membership=Depends(get_membership)):
    rows = (
        db.query(DocumentTemplate)
        .filter(DocumentTemplate.organization_id == membership.organization_id)
        .order_by(DocumentTemplate.created_at.desc())
        .all()
    )
    return [serialize_template(row) for row in rows]


@router.post("", status_code=201)
async def upload_template(
    file: UploadFile = File(...),
    name: str | None = Form(default=None),
    db: Session = Depends(get_db),
    membership=Depends(get_membership),
):
    filename = Path(file.filename or "plantilla.docx").name
    if Path(filename).suffix.lower() != ".docx":
        raise HTTPException(status_code=415, detail="Solo se permiten plantillas Word .docx")
    upload_limit = settings.max_upload_mb * 1024 * 1024
    data = await file.read(upload_limit + 1)
    if len(data) > upload_limit:
        raise HTTPException(status_code=413, detail="El archivo supera el límite de 15 MB")
    template = create_template(db, membership.organization_id, filename, data, name)
    return serialize_template(template, include_detail=True)


@router.get("/{template_id}/original")
def download_template_original(
    template_id: int,
    db: Session = Depends(get_db),
    membership=Depends(get_membership),
):
    template = get_template_for_organization(db, template_id, membership.organization_id)
    path = safe_storage_path(template.stored_name)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="El archivo original de la plantilla no está disponible")
    return FileResponse(
        path,
        filename=template.original_name,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )


@router.get("/{template_id}")
def get_template(template_id: int, db: Session = Depends(get_db), membership=Depends(get_membership)):
    template = get_template_for_organization(db, template_id, membership.organization_id)
    blocks = inspect_docx(load_template_bytes(template))
    result = serialize_template(template, include_detail=True)
    result["blocks"] = blocks
    return result


@router.post("/{template_id}/fields", status_code=201)
def add_template_field(
    template_id: int,
    payload: TemplateFieldCreate,
    db: Session = Depends(get_db),
    membership=Depends(get_membership),
):
    template = get_template_for_organization(db, template_id, membership.organization_id)
    field = create_field(db, template, payload)
    return serialize_field(field)


@router.patch("/{template_id}/fields/{field_id}")
def update_template_field(
    template_id: int,
    field_id: int,
    payload: TemplateFieldUpdate,
    db: Session = Depends(get_db),
    membership=Depends(get_membership),
):
    template = get_template_for_organization(db, template_id, membership.organization_id)
    field = (
        db.query(TemplateField)
        .filter(
            TemplateField.id == field_id,
            TemplateField.template_id == template.id,
            TemplateField.organization_id == membership.organization_id,
        )
        .first()
    )
    if not field:
        raise HTTPException(status_code=404, detail="Campo no encontrado")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(field, key, value)
    db.commit()
    db.refresh(field)
    return serialize_field(field)


@router.delete("/{template_id}/fields/{field_id}", status_code=204)
def delete_template_field(
    template_id: int,
    field_id: int,
    db: Session = Depends(get_db),
    membership=Depends(get_membership),
):
    template = get_template_for_organization(db, template_id, membership.organization_id)
    field = (
        db.query(TemplateField)
        .filter(
            TemplateField.id == field_id,
            TemplateField.template_id == template.id,
            TemplateField.organization_id == membership.organization_id,
        )
        .first()
    )
    if not field:
        raise HTTPException(status_code=404, detail="Campo no encontrado")
    db.delete(field)
    db.commit()


@router.post("/{template_id}/generate", status_code=201)
def generate_from_template(
    template_id: int,
    payload: TemplateGenerateIn,
    db: Session = Depends(get_db),
    membership=Depends(get_membership),
):
    template = get_template_for_organization(db, template_id, membership.organization_id)
    submission = generate_document(db, template, payload)
    return {
        "submission_id": submission.id,
        "output_name": submission.output_name,
        "created_at": submission.created_at,
        "download_url": f"/templates/submissions/{submission.id}/download",
    }


@router.get("/{template_id}/submissions")
def list_template_submissions(
    template_id: int,
    db: Session = Depends(get_db),
    membership=Depends(get_membership),
):
    template = get_template_for_organization(db, template_id, membership.organization_id)
    rows = (
        db.query(TemplateSubmission)
        .filter(
            TemplateSubmission.template_id == template.id,
            TemplateSubmission.organization_id == membership.organization_id,
        )
        .order_by(TemplateSubmission.created_at.desc())
        .all()
    )
    return [
        {"id": row.id, "output_name": row.output_name, "created_at": row.created_at, "download_url": f"/templates/submissions/{row.id}/download"}
        for row in rows
    ]


@router.get("/submissions/{submission_id}/download")
def download_submission(
    submission_id: int,
    db: Session = Depends(get_db),
    membership=Depends(get_membership),
):
    submission = get_submission_for_organization(db, submission_id, membership.organization_id)
    path = safe_storage_path(submission.output_stored_name)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="El documento generado ya no está disponible")
    return FileResponse(
        path,
        filename=submission.output_name,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
