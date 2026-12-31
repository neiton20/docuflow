from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field

class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    organization_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

class ClientIn(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    email: EmailStr | None = None
    phone: str | None = None
    tax_id: str | None = None
    notes: str | None = None

class ClientOut(ClientIn):
    id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class CaseIn(BaseModel):
    client_id: int
    title: str = Field(min_length=2, max_length=180)
    description: str | None = None

class CaseOut(BaseModel):
    id: int
    client_id: int
    title: str
    description: str | None
    status: str
    created_at: datetime
    client_name: str
