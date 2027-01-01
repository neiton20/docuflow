from io import BytesIO
from uuid import uuid4

from docx import Document
from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def register_account():
    suffix = uuid4().hex[:10]
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Usuario de prueba",
            "organization_name": f"Organización {suffix}",
            "email": f"{suffix}@example.com",
            "password": "clave-de-prueba-123",
        },
    )
    assert response.status_code == 201
    return response.json()["access_token"]


def make_docx():
    document = Document()
    paragraph = document.add_paragraph()
    paragraph.add_run("Nombre del cliente: ")
    paragraph.add_run("María").bold = True
    paragraph.add_run(" Pérez")
    document.add_paragraph("Documento original conservado.")
    output = BytesIO()
    document.save(output)
    return output.getvalue()


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_upload_create_field_and_generate_docx():
    token = register_account()
    upload_response = client.post(
        "/api/templates",
        headers=auth(token),
        files={
            "file": (
                "contrato.docx",
                make_docx(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        data={"name": "Contrato de prueba"},
    )
    assert upload_response.status_code == 201, upload_response.text
    template_id = upload_response.json()["id"]

    detail = client.get(f"/api/templates/{template_id}", headers=auth(token))
    assert detail.status_code == 200
    block = next(item for item in detail.json()["blocks"] if item["text"].startswith("Nombre del cliente:"))
    selected = "María Pérez"
    start = block["text"].index(selected)

    field_response = client.post(
        f"/api/templates/{template_id}/fields",
        headers=auth(token),
        json={
            "field_key": "nombre_cliente",
            "label": "Nombre del cliente",
            "field_type": "text",
            "block_id": block["block_id"],
            "start_offset": start,
            "end_offset": start + len(selected),
            "selected_text": selected,
            "required": True,
        },
    )
    assert field_response.status_code == 201, field_response.text

    generated = client.post(
        f"/api/templates/{template_id}/generate",
        headers=auth(token),
        json={"values": {"nombre_cliente": "Andrea Gómez"}},
    )
    assert generated.status_code == 201, generated.text

    downloaded = client.get(f"/api{generated.json()['download_url']}", headers=auth(token))
    assert downloaded.status_code == 200
    output_document = Document(BytesIO(downloaded.content))
    output_text = "\n".join(paragraph.text for paragraph in output_document.paragraphs)
    assert "Nombre del cliente: Andrea Gómez" in output_text
    assert "María Pérez" not in output_text
    assert "Documento original conservado." in output_text


def test_templates_are_isolated_by_organization():
    token_a = register_account()
    token_b = register_account()
    uploaded = client.post(
        "/api/templates",
        headers=auth(token_a),
        files={
            "file": (
                "privado.docx",
                make_docx(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert uploaded.status_code == 201
    template_id = uploaded.json()["id"]

    other_list = client.get("/api/templates", headers=auth(token_b))
    assert other_list.status_code == 200
    assert other_list.json() == []

    other_detail = client.get(f"/api/templates/{template_id}", headers=auth(token_b))
    assert other_detail.status_code == 404


def test_template_upload_rejects_non_docx():
    token = register_account()
    response = client.post(
        "/api/templates",
        headers=auth(token),
        files={"file": ("documento.docx", b"esto no es un Word", "application/octet-stream")},
    )
    assert response.status_code == 415
