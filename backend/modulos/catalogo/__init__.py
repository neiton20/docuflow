"""Módulo independiente: tipos de documento y campos (catálogo)."""

from backend.modulos.catalogo import models  # noqa: F401
from backend.modulos.catalogo.router import router

__all__ = ["router", "models"]
