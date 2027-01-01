"""Extracción de campos de plantilla desde fotos, con Gemini."""

import json

from google import genai
from google.genai import types
from google.genai.errors import APIError

from backend.app.core.config import settings

_MODELO = "gemini-3.5-flash-lite"

_client = genai.Client(api_key=settings.gemini_api_key) if settings.gemini_api_key else None


def extraer_campos_plantilla(imagenes: list[tuple[bytes, str]], campos: list[dict]) -> dict[str, str]:
    """Devuelve {fieldId: valor} solo con datos visibles en las imágenes."""
    if not _client:
        raise RuntimeError("No está configurada la variable GEMINI_API_KEY.")
    if not imagenes:
        raise ValueError("No se recibieron imágenes para analizar.")
    if not campos:
        raise ValueError("El formulario no tiene campos para completar.")

    descripcion = [
        {
            "fieldId": str(c.get("fieldId") or ""),
            "fieldName": str(c.get("fieldName") or ""),
            "dataType": str(c.get("dataType") or "Texto"),
            "ejemploEnPlantilla": c.get("selectedText") or None,
        }
        for c in campos
        if c.get("fieldId")
    ]

    prompt = f"""
Eres un extractor de datos de documentos. Recibes fotos (cédula, constancia,
certificación, recibos u otros) y la lista de campos que un formulario necesita.

Lee todas las imágenes. Completa cada campo solo con texto que se vea escrito.
No inventes, no corrijas nombres y no completes un campo si no está en las fotos.

Reglas de formato:
- Fecha: YYYY-MM-DD. Copia día, mes y año tal como aparecen.
- Número y Moneda: número JSON con punto decimal, sin separador de miles ni símbolo.
- Texto, Identificación y Dirección: texto exacto, conservando mayúsculas.
- Si un valor no aparece, omite ese fieldId. No uses null ni cadenas vacías.

Campos del formulario:
{json.dumps(descripcion, ensure_ascii=False)}

Devuelve ÚNICAMENTE un objeto JSON, sin Markdown, con esta forma:
{{"values":[{{"fieldId":"...","value":"..."}}]}}
Usa exactamente los fieldId de la lista. No agregues otros.
"""

    contents = [prompt]
    for data, mime in imagenes:
        contents.append(types.Part.from_bytes(data=data, mime_type=mime))

    try:
        response = _client.models.generate_content(model=_MODELO, contents=contents)
    except APIError as error:
        if getattr(error, "code", None) == 503:
            raise RuntimeError(
                "La inteligencia artificial está ocupada. Espera un minuto y vuelve a intentar."
            ) from error
        raise

    texto = (response.text or "").strip()
    if texto.startswith("```"):
        texto = texto[3:].strip()
        if texto[:4].casefold() == "json":
            texto = texto[4:].strip()
    if texto.endswith("```"):
        texto = texto[:-3].strip()

    try:
        resultado = json.loads(texto)
    except json.JSONDecodeError as error:
        raise ValueError("La respuesta de la IA no tiene un formato JSON válido.") from error

    items = resultado.get("values") if isinstance(resultado, dict) else None
    if not isinstance(items, list):
        raise ValueError("La IA debe devolver un objeto JSON con la clave values.")

    permitidos = {item["fieldId"] for item in descripcion}
    por_nombre = {item["fieldName"].casefold(): item["fieldId"] for item in descripcion if item["fieldName"]}
    salida: dict[str, str] = {}
    for item in items:
        if not isinstance(item, dict):
            continue
        field_id = str(item.get("fieldId") or "")
        if field_id not in permitidos:
            field_id = por_nombre.get(str(item.get("fieldName") or "").casefold(), "")
        if not field_id:
            continue
        valor = item.get("value")
        if valor is None:
            continue
        texto_valor = str(valor).strip()
        if texto_valor:
            salida[field_id] = texto_valor
    return salida
