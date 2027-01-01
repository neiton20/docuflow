from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.core.config import settings
from backend.app.db import Base, engine
from backend.app import models
from backend.app.routers import auth, clients, cases, files
from backend.modulos.plantillas import models as plantillas_models
from backend.modulos.plantillas.router import router as plantillas_router

# Importar los modelos registra sus tablas en el metadata compartido.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.app_name,
    version="0.2.0",
    description="Gestión de clientes, expedientes y plantillas DOCX de DocuFlow",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router, prefix="/api")
app.include_router(clients.router, prefix="/api")
app.include_router(cases.router, prefix="/api")
app.include_router(files.router, prefix="/api")
app.include_router(plantillas_router, prefix="/api")


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.app_name}


@app.get("/")
def root():
    return {"message": "DocuFlow API", "docs": "/docs"}
