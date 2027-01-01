import hashlib
import io
import re
import zipfile
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

from pydantic import EmailStr, TypeAdapter, ValidationError
from uuid import uuid4

from docx import Document
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph
from fastapi import HTTPException
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.modulos.plantillas.models import DocumentTemplate, TemplateField, TemplateSubmission


MAX_DOCX_UNPACKED_BYTES = 60 * 1024 * 1024
MAX_DOCX_ENTRIES = 3000


def storage_root() -> Path:
    root = Path(settings.storage_dir).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def safe_storage_path(stored_name: str) -> Path:
    root = storage_root()
    path = (root / stored_name).resolve()
    if root not in path.parents:
        raise HTTPException(status_code=404, detail="Archivo no encontrado")
    return path


def validate_docx(data: bytes) -> Document:
    if not data:
        raise HTTPException(status_code=400, detail="El archivo está vacío")
    try:
        stream = io.BytesIO(data)
        with zipfile.ZipFile(stream) as archive:
            entries = archive.infolist()
            if len(entries) > MAX_DOCX_ENTRIES:
                raise HTTPException(status_code=413, detail="El documento contiene demasiados componentes")
            unpacked_size = sum(entry.file_size for entry in entries)
            if unpacked_size > MAX_DOCX_UNPACKED_BYTES:
                raise HTTPException(status_code=413, detail="El documento es demasiado complejo para procesarlo")
            names = set(archive.namelist())
            if "word/document.xml" not in names or "[Content_Types].xml" not in names:
                raise HTTPException(status_code=415, detail="El archivo no parece ser un documento Word DOCX válido")
    except zipfile.BadZipFile:
        raise HTTPException(status_code=415, detail="El archivo no es un DOCX válido")

    try:
        return Document(io.BytesIO(data))
    except Exception as exc:
        raise HTTPException(status_code=415, detail="No se pudo interpretar el documento Word") from exc


def _paragraph_text(paragraph: Paragraph) -> str:
    return "".join(node.text or "" for node in paragraph._p.iter(qn("w:t")))


def _make_block(block_id: str, kind: str, paragraph: Paragraph) -> dict:
    text = _paragraph_text(paragraph)
    # Solo se habilita selección cuando el texto visual coincide con los nodos editables.
    editable = bool(text) and paragraph.text == text
    return {
        "block_id": block_id,
        "kind": kind,
        "text": text,
        "editable": editable,
    }


def _walk_table(table: Table, prefix: str):
    seen_cells = set()
    for row_index, row in enumerate(table.rows):
        for cell_index, cell in enumerate(row.cells):
            token = id(cell._tc)
            if token in seen_cells:
                continue
            seen_cells.add(token)
            paragraph_index = 0
            nested_table_index = 0
            for child in cell._tc.iterchildren():
                if child.tag == qn("w:p"):
                    paragraph = Paragraph(child, cell)
                    block_id = f"{prefix}:tr:{row_index}:tc:{cell_index}:p:{paragraph_index}"
                    yield _make_block(block_id, "table_cell", paragraph)
                    paragraph_index += 1
                elif child.tag == qn("w:tbl"):
                    nested = Table(child, cell)
                    nested_prefix = f"{prefix}:tr:{row_index}:tc:{cell_index}:tbl:{nested_table_index}"
                    yield from _walk_table(nested, nested_prefix)
                    nested_table_index += 1


def iter_document_blocks(document: Document):
    paragraph_index = 0
    table_index = 0
    for child in document.element.body.iterchildren():
        if child.tag == qn("w:p"):
            paragraph = Paragraph(child, document)
            yield _make_block(f"body:p:{paragraph_index}", "paragraph", paragraph)
            paragraph_index += 1
        elif child.tag == qn("w:tbl"):
            table = Table(child, document)
            yield from _walk_table(table, f"body:tbl:{table_index}")
            table_index += 1


def inspect_docx(data: bytes) -> list[dict]:
    document = validate_docx(data)
    blocks = list(iter_document_blocks(document))
    return [
        {
            **block,
            "position": index + 1,
            "warning": None if block["editable"] else (
                "Este párrafo contiene saltos u objetos de Word y no admite selección en esta versión."
            ),
        }
        for index, block in enumerate(blocks)
    ]


def _paragraph_map(document: Document) -> dict[str, Paragraph]:
    result = {}
    paragraph_index = 0
    table_index = 0
    for child in document.element.body.iterchildren():
        if child.tag == qn("w:p"):
            result[f"body:p:{paragraph_index}"] = Paragraph(child, document)
            paragraph_index += 1
        elif child.tag == qn("w:tbl"):
            table = Table(child, document)
            result.update(_table_paragraph_map(table, f"body:tbl:{table_index}"))
            table_index += 1
    return result


def _table_paragraph_map(table: Table, prefix: str) -> dict[str, Paragraph]:
    result = {}
    seen_cells = set()
    for row_index, row in enumerate(table.rows):
        for cell_index, cell in enumerate(row.cells):
            token = id(cell._tc)
            if token in seen_cells:
                continue
            seen_cells.add(token)
            paragraph_index = 0
            nested_table_index = 0
            for child in cell._tc.iterchildren():
                if child.tag == qn("w:p"):
                    result[f"{prefix}:tr:{row_index}:tc:{cell_index}:p:{paragraph_index}"] = Paragraph(child, cell)
                    paragraph_index += 1
                elif child.tag == qn("w:tbl"):
                    nested = Table(child, cell)
                    nested_prefix = f"{prefix}:tr:{row_index}:tc:{cell_index}:tbl:{nested_table_index}"
                    result.update(_table_paragraph_map(nested, nested_prefix))
                    nested_table_index += 1
    return result


def _set_text_node(node, value: str):
    node.text = value
    space_key = "{http://www.w3.org/XML/1998/namespace}space"
    if value.startswith(" ") or value.endswith(" "):
        node.set(space_key, "preserve")
    else:
        node.attrib.pop(space_key, None)


def replace_paragraph_range(paragraph: Paragraph, start: int, end: int, expected: str, replacement: str):
    nodes = list(paragraph._p.iter(qn("w:t")))
    text = "".join(node.text or "" for node in nodes)
    if text != paragraph.text or text[start:end] != expected:
        raise HTTPException(
            status_code=409,
            detail="La plantilla ya no coincide con la selección guardada. Revisa y vuelve a vincular ese campo.",
        )
    if start < 0 or end <= start or end > len(text):
        raise HTTPException(status_code=422, detail="El rango del campo no es válido")

    cursor = 0
    affected = []
    for node in nodes:
        value = node.text or ""
        node_start = cursor
        node_end = cursor + len(value)
        if node_end > start and node_start < end:
            affected.append((node, node_start, node_end, value))
        cursor = node_end

    if not affected:
        raise HTTPException(status_code=409, detail="No se pudo localizar el texto seleccionado")

    first_node, first_start, _, first_text = affected[0]
    last_node, last_start, _, last_text = affected[-1]
    prefix = first_text[: max(0, start - first_start)]
    suffix = last_text[max(0, end - last_start):]

    if len(affected) == 1:
        _set_text_node(first_node, prefix + replacement + suffix)
        return

    _set_text_node(first_node, prefix + replacement)
    for node, _, _, _ in affected[1:-1]:
        _set_text_node(node, "")
    _set_text_node(last_node, suffix)


def serialize_field(field: TemplateField) -> dict:
    return {
        "id": field.id,
        "field_key": field.field_key,
        "label": field.label,
        "field_type": field.field_type,
        "block_id": field.block_id,
        "start_offset": field.start_offset,
        "end_offset": field.end_offset,
        "selected_text": field.selected_text,
        "required": field.required,
        "help_text": field.help_text,
        "sort_order": field.sort_order,
    }


def serialize_template(template: DocumentTemplate, include_detail: bool = False) -> dict:
    result = {
        "id": template.id,
        "name": template.name,
        "original_name": template.original_name,
        "size": template.size,
        "field_count": len(template.fields),
        "created_at": template.created_at,
    }
    if include_detail:
        result["fields"] = [serialize_field(item) for item in sorted(template.fields, key=lambda x: (x.sort_order, x.id))]
    return result


def get_template_for_organization(db: Session, template_id: int, organization_id: int) -> DocumentTemplate:
    template = (
        db.query(DocumentTemplate)
        .filter(
            DocumentTemplate.id == template_id,
            DocumentTemplate.organization_id == organization_id,
        )
        .first()
    )
    if not template:
        raise HTTPException(status_code=404, detail="Plantilla no encontrada")
    return template


def create_template(db: Session, organization_id: int, original_name: str, data: bytes, display_name: str | None):
    document = validate_docx(data)
    del document
    original = Path(original_name).name
    clean_name = (display_name or Path(original).stem).strip()[:180] or "Plantilla sin nombre"
    directory = Path("plantillas") / str(organization_id)
    stored_name = (directory / f"{uuid4().hex}.docx").as_posix()
    destination = safe_storage_path(stored_name)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(data)

    record = DocumentTemplate(
        organization_id=organization_id,
        name=clean_name,
        original_name=original[:255],
        stored_name=stored_name,
        size=len(data),
        sha256=hashlib.sha256(data).hexdigest(),
    )
    try:
        db.add(record)
        db.commit()
        db.refresh(record)
    except Exception:
        db.rollback()
        destination.unlink(missing_ok=True)
        raise
    return record


def load_template_bytes(template: DocumentTemplate) -> bytes:
    path = safe_storage_path(template.stored_name)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="El archivo original de la plantilla no está disponible")
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != template.sha256:
        raise HTTPException(status_code=409, detail="El archivo original de la plantilla cambió o está dañado")
    return data


def create_field(db: Session, template: DocumentTemplate, payload):
    if not re.fullmatch(r"[a-z][a-z0-9_]{1,63}", payload.field_key):
        raise HTTPException(status_code=422, detail="La clave debe comenzar con una letra y usar minúsculas, números o guion bajo")

    raw = load_template_bytes(template)
    document = validate_docx(raw)
    paragraph = _paragraph_map(document).get(payload.block_id)
    if not paragraph:
        raise HTTPException(status_code=422, detail="No se encontró el párrafo seleccionado")
    block_text = _paragraph_text(paragraph)
    if not paragraph.text == block_text or block_text[payload.start_offset:payload.end_offset] != payload.selected_text:
        raise HTTPException(status_code=409, detail="La selección ya no coincide con el documento original")
    if db.query(TemplateField).filter(
        TemplateField.template_id == template.id,
        TemplateField.field_key == payload.field_key,
    ).first():
        raise HTTPException(status_code=409, detail="Ya existe un campo con esa clave")

    overlaps = db.query(TemplateField).filter(
        TemplateField.template_id == template.id,
        TemplateField.block_id == payload.block_id,
        TemplateField.start_offset < payload.end_offset,
        TemplateField.end_offset > payload.start_offset,
    ).first()
    if overlaps:
        raise HTTPException(status_code=409, detail="Esta selección se superpone con otro campo existente")

    field = TemplateField(
        organization_id=template.organization_id,
        template_id=template.id,
        field_key=payload.field_key,
        label=payload.label.strip(),
        field_type=payload.field_type,
        block_id=payload.block_id,
        start_offset=payload.start_offset,
        end_offset=payload.end_offset,
        selected_text=payload.selected_text,
        context_before=block_text[max(0, payload.start_offset - 40):payload.start_offset],
        context_after=block_text[payload.end_offset:payload.end_offset + 40],
        required=payload.required,
        help_text=payload.help_text,
        sort_order=db.query(TemplateField).filter(TemplateField.template_id == template.id).count(),
    )
    db.add(field)
    db.commit()
    db.refresh(field)
    return field


def generate_document(db: Session, template: DocumentTemplate, payload):
    fields = list(template.fields)
    known_keys = {field.field_key for field in fields}
    unknown = set(payload.values) - known_keys
    if unknown:
        raise HTTPException(status_code=422, detail=f"El formulario contiene campos desconocidos: {', '.join(sorted(unknown))}")

    values = {}
    for field in fields:
        raw_value = payload.values.get(field.field_key)
        if raw_value is None:
            value = ""
        elif field.field_type == "checkbox":
            if not isinstance(raw_value, bool):
                raise HTTPException(status_code=422, detail=f"El campo «{field.label}» debe ser verdadero o falso")
            value = "Sí" if raw_value else "No"
        else:
            if isinstance(raw_value, (dict, list)):
                raise HTTPException(status_code=422, detail=f"El campo «{field.label}» debe contener un valor simple")
            value = str(raw_value).strip()
            if value and field.field_type in {"number", "currency"}:
                try:
                    number = Decimal(value)
                    if not number.is_finite():
                        raise InvalidOperation
                    value = format(number, "f")
                except InvalidOperation:
                    raise HTTPException(status_code=422, detail=f"El campo «{field.label}» debe contener un número válido")
            elif value and field.field_type == "date":
                try:
                    date.fromisoformat(value)
                except ValueError:
                    raise HTTPException(status_code=422, detail=f"El campo «{field.label}» debe contener una fecha válida (AAAA-MM-DD)")
            elif value and field.field_type == "email":
                try:
                    value = str(TypeAdapter(EmailStr).validate_python(value))
                except ValidationError:
                    raise HTTPException(status_code=422, detail=f"El campo «{field.label}» debe contener un correo válido")
        if field.required and not value:
            raise HTTPException(status_code=422, detail=f"El campo «{field.label}» es obligatorio")
        if "\\n" in value or "\\r" in value:
            raise HTTPException(status_code=422, detail=f"El campo «{field.label}» debe contener una sola línea")
        values[field.field_key] = value

    raw = load_template_bytes(template)
    document = validate_docx(raw)
    paragraphs = _paragraph_map(document)
    grouped = {}
    for field in fields:
        grouped.setdefault(field.block_id, []).append(field)

    for block_id, block_fields in grouped.items():
        paragraph = paragraphs.get(block_id)
        if paragraph is None:
            raise HTTPException(status_code=409, detail="No se pudo localizar un párrafo vinculado en la plantilla")
        for field in sorted(block_fields, key=lambda item: item.start_offset, reverse=True):
            replace_paragraph_range(
                paragraph,
                field.start_offset,
                field.end_offset,
                field.selected_text,
                values[field.field_key],
            )

    output = io.BytesIO()
    document.save(output)
    generated = output.getvalue()
    display_name = (payload.output_name or template.name).strip()[:180] or template.name
    safe_name = re.sub(r"[^A-Za-z0-9._-]+", "_", display_name).strip("._") or "documento"
    output_name = f"{safe_name}.docx"
    stored_name = (Path("plantillas") / str(template.organization_id) / "generados" / f"{uuid4().hex}.docx").as_posix()
    destination = safe_storage_path(stored_name)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(generated)

    submission = TemplateSubmission(
        organization_id=template.organization_id,
        template_id=template.id,
        values_json=values,
        output_name=output_name,
        output_stored_name=stored_name,
    )
    try:
        db.add(submission)
        db.commit()
        db.refresh(submission)
    except Exception:
        db.rollback()
        destination.unlink(missing_ok=True)
        raise
    return submission


def get_submission_for_organization(db: Session, submission_id: int, organization_id: int) -> TemplateSubmission:
    submission = (
        db.query(TemplateSubmission)
        .filter(
            TemplateSubmission.id == submission_id,
            TemplateSubmission.organization_id == organization_id,
        )
        .first()
    )
    if not submission:
        raise HTTPException(status_code=404, detail="Documento generado no encontrado")
    return submission
