from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator
from typing import Optional

from app.utils.datetime_utils import ISTDatetime, OptionalISTDatetime


def _strip_optional_str(value):
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned or None
    return value


def _normalize_email(value):
    if isinstance(value, str):
        return value.strip().lower()
    return value


class UserRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100, description="Candidate's full name")
    email: EmailStr = Field(..., description="Valid candidate email address")
    password: str = Field(..., min_length=6, max_length=128, description="Password (minimum 6 characters)")
    university: Optional[str] = Field(None, max_length=150, description="University / Institution name")
    major: Optional[str] = Field(None, max_length=100, description="Field of study or major")
    graduation_year: Optional[int] = Field(None, ge=2020, le=2035, description="Expected graduation year")
    github_url: Optional[str] = Field(None, max_length=300, description="GitHub profile URL")
    bio: Optional[str] = Field(None, max_length=1500, description="Student bio / summary")
    permanent_address: Optional[str] = Field(None, max_length=500, description="Student permanent address")

    @field_validator("full_name", mode="before")
    @classmethod
    def _clean_full_name(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("email", mode="before")
    @classmethod
    def _clean_email(cls, value):
        return _normalize_email(value)

    @field_validator("university", "major", "github_url", "bio", "permanent_address", mode="before")
    @classmethod
    def _clean_optional_fields(cls, value):
        return _strip_optional_str(value)

    @field_validator("graduation_year", mode="before")
    @classmethod
    def _clean_graduation_year(cls, value):
        if value == "":
            return None
        return value


class UserLoginRequest(BaseModel):
    email: EmailStr = Field(..., description="Registered email address")
    password: str = Field(..., min_length=1, description="Account password")

    @field_validator("email", mode="before")
    @classmethod
    def _clean_email(cls, value):
        return _normalize_email(value)

class UserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    university: Optional[str] = None
    major: Optional[str] = None
    graduation_year: Optional[int] = None
    github_url: Optional[str] = None
    bio: Optional[str] = None
    permanent_address: Optional[str] = None
    role: str = "STUDENT"
    is_active: bool
    created_at: ISTDatetime
    updated_at: OptionalISTDatetime = None

    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=100)
    university: Optional[str] = Field(None, max_length=150)
    major: Optional[str] = Field(None, max_length=100)
    graduation_year: Optional[int] = Field(None, ge=2020, le=2035)
    github_url: Optional[str] = Field(None, max_length=300)
    bio: Optional[str] = Field(None, max_length=1500)
    permanent_address: Optional[str] = Field(None, max_length=500)

    @field_validator("full_name", "university", "major", "github_url", "bio", "permanent_address", mode="before")
    @classmethod
    def _clean_optional_fields(cls, value):
        return _strip_optional_str(value)

    @field_validator("graduation_year", mode="before")
    @classmethod
    def _clean_graduation_year(cls, value):
        if value == "":
            return None
        return value

    model_config = ConfigDict(from_attributes=True)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)
