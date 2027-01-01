from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


FieldType = Literal["text", "number", "currency", "date", "email", "checkbox"]


class TemplateFieldCreate(BaseModel):
    field_key: str = Field(pattern=r"^[a-z][a-z0-9_]{1,63}$", max_length=64)
    label: str = Field(min_length=2, max_length=120)
    field_type: FieldType = "text"
    block_id: str = Field(min_length=3, max_length=255)
    start_offset: int = Field(ge=0)
    end_offset: int = Field(gt=0)
    selected_text: str = Field(min_length=1, max_length=2000)
    required: bool = False
    help_text: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_range(self):
        if self.end_offset <= self.start_offset:
            raise ValueError("El final de la selección debe ser posterior al inicio")
        if self.end_offset - self.start_offset != len(self.selected_text):
            raise ValueError("El rango no coincide con la longitud del texto seleccionado")
        return self


class TemplateFieldUpdate(BaseModel):
    label: str | None = Field(default=None, min_length=2, max_length=120)
    field_type: FieldType | None = None
    required: bool | None = None
    help_text: str | None = Field(default=None, max_length=500)


class TemplateGenerateIn(BaseModel):
    values: dict[str, Any] = Field(default_factory=dict)
    output_name: str | None = Field(default=None, max_length=180)
