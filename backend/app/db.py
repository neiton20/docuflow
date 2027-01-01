"""Compatibilidad para el código heredado; la conexión vive en backend.database."""

from backend.database.database import Base, SessionLocal, engine, get_db

__all__ = ["Base", "SessionLocal", "engine", "get_db"]
