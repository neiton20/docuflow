"""Modelos del módulo catálogo (tipos de documento y campos)."""

from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from backend.app.db import Base


class DocumentType(Base):
    __tablename__ = "document_types"

    id = Column(String(36), primary_key=True)
    name = Column(String(120), nullable=False)
    description = Column(String(255), nullable=True, default="")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    fields = relationship("DocumentField", back_populates="document_type", cascade="all, delete-orphan")


class DocumentField(Base):
    __tablename__ = "document_fields"

    id = Column(String(36), primary_key=True)
    document_type_id = Column(String(36), ForeignKey("document_types.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    description = Column(String(255), nullable=True, default="")
    data_type = Column(String(40), nullable=False, default="Texto")
    required = Column(Boolean, nullable=False, default=True)
    sort_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    document_type = relationship("DocumentType", back_populates="fields")
