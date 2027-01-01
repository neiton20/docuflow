"""Schemas Pydantic del módulo catálogo."""

from typing import Optional

from pydantic import BaseModel, Field


class DocumentFieldBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: str = Field("", max_length=255)
    data_type: str = Field("Texto", max_length=40)
    required: bool = True


class DocumentFieldCreate(DocumentFieldBase):
    document_type_id: str


class DocumentFieldUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    description: Optional[str] = Field(None, max_length=255)
    data_type: Optional[str] = Field(None, max_length=40)
    required: Optional[bool] = None
    document_type_id: Optional[str] = None


class DocumentFieldOut(DocumentFieldBase):
    id: str
    document_type_id: str

    class Config:
        from_attributes = True


class DocumentTypeBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: str = Field("", max_length=255)


class DocumentTypeCreate(DocumentTypeBase):
    pass


class DocumentTypeUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    description: Optional[str] = Field(None, max_length=255)


class DocumentTypeOut(DocumentTypeBase):
    id: str
    field_count: int = 0

    class Config:
        from_attributes = True


class DocumentTypeDetail(DocumentTypeOut):
    fields: list = []
