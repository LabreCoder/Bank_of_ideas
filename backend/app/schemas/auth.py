"""Schemas for login and account management.

Passwords do NOT use INPUT_CONFIG (which strips leading/trailing whitespace): the password
counts exactly as typed (UC-04). The e-mail is normalized in the service.
"""
from datetime import datetime
from typing import Any, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

_RAW = ConfigDict(extra="ignore")

Role = Literal["admin", "member"]
TokenPurpose = Literal["invite", "reset"]
# Interface language of the account (i18n.LANGUAGES; app_user.language, migration 0010_user_language).
Language = Literal["en", "pt-BR"]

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
    # UC-15: are there ideas from before accounts (owner without an account) that only admins see?
    # The frontend shows the fixed notice in Ideas to the member while this is True.
    legacy_ideas_pending: bool = False
    # Language chosen in the account; null = not chosen yet (the screen then uses the browser's).
    language: Optional[Language] = None


class LoginResponse(BaseModel):
    user: MeResponse
    notices: List[str] = []


class LanguageUpdate(BaseModel):
    """PUT /auth/me/language: the account's interface language."""
    model_config = ConfigDict(extra="forbid")
    language: Language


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
    # Existing owner without an account, or a new one with owner_name.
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
    # UX review (UX-19): the account has ideas or cycles, so it can't be deleted (only
    # deactivated or anonymized). Settings disables "Delete" up front with the reason.
    has_data: bool = False


class InviteResponse(BaseModel):
    user: UserResponse
    # Shown only once; the API doesn't store the token.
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
