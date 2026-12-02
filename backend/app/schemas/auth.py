"""Schemas do login e da gestão de contas.

Senhas NÃO usam INPUT_CONFIG (que tira espaços das pontas): a senha vale exatamente
como digitada (UC-04). O e-mail é normalizado no service.
"""
from datetime import datetime
from typing import Any, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

_RAW = ConfigDict(extra="ignore")

Role = Literal["admin", "member"]
TokenPurpose = Literal["invite", "reset"]

_PASSWORD = Field(min_length=1, max_length=1024)
_EMAIL = Field(min_length=1, max_length=320)


class AuthStatusResponse(BaseModel):
    admin_exists: bool


class LoginRequest(BaseModel):
    model_config = _RAW
    email: str = _EMAIL
    password: str = _PASSWORD
    remember: bool = False


class MeResponse(BaseModel):
    id: int
    email: str
    name: Optional[str]
    role: Role
    owner_id: int
    created_at: datetime
    last_login_at: Optional[datetime] = None
    # UC-15: há ideias de antes das contas (owner sem conta) que só admins veem?
    # O frontend mostra o aviso fixo em Ideas para o member enquanto for True.
    legacy_ideas_pending: bool = False


class LoginResponse(BaseModel):
    user: MeResponse
    notices: List[str] = []


class ProfileUpdate(BaseModel):
    model_config = _RAW
    name: Optional[str] = Field(default=None, max_length=200)
    email: Optional[str] = Field(default=None, max_length=320)
    current_password: Optional[str] = Field(default=None, max_length=1024)


class PasswordChange(BaseModel):
    model_config = _RAW
    current_password: str = _PASSWORD
    new_password: str = _PASSWORD
    confirm_password: Optional[str] = Field(default=None, max_length=1024)


class TokenCheckRequest(BaseModel):
    model_config = _RAW
    token: str = Field(min_length=1, max_length=200)
    purpose: TokenPurpose


class TokenCheckResponse(BaseModel):
    email: str
    name: Optional[str]


class AcceptInviteRequest(BaseModel):
    model_config = _RAW
    token: str = Field(min_length=1, max_length=200)
    password: str = _PASSWORD
    confirm_password: Optional[str] = Field(default=None, max_length=1024)
    name: Optional[str] = Field(default=None, max_length=200)


class ResetPasswordRequest(BaseModel):
    model_config = _RAW
    token: str = Field(min_length=1, max_length=200)
    password: str = _PASSWORD
    confirm_password: Optional[str] = Field(default=None, max_length=1024)


class UserInvite(BaseModel):
    model_config = _RAW
    email: str = _EMAIL
    role: Role = "member"
    # Owner existente sem conta, ou um novo com owner_name.
    owner_id: Optional[int] = None
    owner_name: Optional[str] = Field(default=None, max_length=200)


class UserUpdate(BaseModel):
    model_config = _RAW
    name: Optional[str] = Field(default=None, max_length=200)
    email: Optional[str] = Field(default=None, max_length=320)
    role: Optional[Role] = None
    owner_id: Optional[int] = None


class UserResponse(BaseModel):
    id: int
    email: str
    name: Optional[str]
    role: Role
    is_active: bool
    status: Literal["Active", "Invited", "Invitation expired", "Locked", "Deactivated"]
    owner_id: int
    created_at: datetime
    last_login_at: Optional[datetime] = None


class InviteResponse(BaseModel):
    user: UserResponse
    # Mostrado uma vez só; a API não guarda o token.
    link: str


class LinkResponse(BaseModel):
    link: str


class AuthEventResponse(BaseModel):
    id: int
    at: datetime
    event: str
    actor: Optional[str]
    target: Optional[str]
    ip: Optional[str]
    user_agent: Optional[str]
    details: Optional[Any]
