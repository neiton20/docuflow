import json

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from backend.app.core.config import settings
from backend.modulos.escaneo.llm.plantillas import extraer_campos_plantilla

router = APIRouter(prefix="/escaneo", tags=["Escaneo"])

_MIME = {
    "image/jpeg": "image/jpeg",
    "image/jpg": "image/jpeg",
    "image/png": "image/png",
    "image/webp": "image/webp",
}
_MAX_IMAGENES = 8


def _mime(content_type: str | None, data: bytes) -> str | None:
    declared = _MIME.get((content_type or "").split(";")[0].strip().lower())
    if declared:
        return declared
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "image/webp"
    return None


@router.post("/extraer")
async def extraer_desde_fotos(
    imagenes: list[UploadFile] = File(...),
    campos: str = Form(...),
):
    try:
        lista = json.loads(campos)
    except json.JSONDecodeError as error:
        raise HTTPException(status_code=400, detail="La lista de campos no es JSON válido.") from error
    if not isinstance(lista, list):
        raise HTTPException(status_code=400, detail="Los campos deben enviarse como una lista.")

    if not imagenes or len(imagenes) > _MAX_IMAGENES:
        raise HTTPException(status_code=400, detail=f"Adjunta entre 1 y {_MAX_IMAGENES} fotos.")

    limite = settings.max_upload_mb * 1024 * 1024
    preparadas: list[tuple[bytes, str]] = []
    for foto in imagenes:
        data = await foto.read()
        if not data:
            continue
        if len(data) > limite:
            raise HTTPException(status_code=400, detail=f"Cada foto debe pesar menos de {settings.max_upload_mb} MB.")
        mime = _mime(foto.content_type, data)
        if not mime:
            raise HTTPException(status_code=400, detail="Solo se aceptan fotos JPG, PNG o WEBP.")
        preparadas.append((data, mime))

    if not preparadas:
        raise HTTPException(status_code=400, detail="No se recibieron fotos.")

    try:
        values = extraer_campos_plantilla(preparadas, lista)
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=502, detail="No se pudo consultar la inteligencia artificial.") from error

    return {"values": values}
