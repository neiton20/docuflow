from uuid import uuid4
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def register_account():
    suffix = uuid4().hex[:10]
    response = client.post("/api/auth/register", json={
        "name": "Usuario de prueba",
        "organization_name": f"Organización {suffix}",
        "email": f"{suffix}@example.test",
        "password": "clave-de-prueba-123"
    })
    assert response.status_code == 201
    return response.json()["access_token"]

def test_registration_and_organization_isolation():
    token_a = register_account()
    token_b = register_account()
    created = client.post("/api/clients", headers={"Authorization": f"Bearer {token_a}"}, json={"name": "Cliente privado"})
    assert created.status_code == 201
    assert created.json()["name"] == "Cliente privado"
    visible_to_a = client.get("/api/clients", headers={"Authorization": f"Bearer {token_a}"})
    visible_to_b = client.get("/api/clients", headers={"Authorization": f"Bearer {token_b}"})
    assert len(visible_to_a.json()) == 1
    assert visible_to_b.json() == []

def test_clients_require_authentication():
    response = client.get("/api/clients")
    assert response.status_code == 401
