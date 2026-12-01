from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Optional

from app.utils.datetime_utils import ISTDatetime, OptionalISTDatetime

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

class UserLoginRequest(BaseModel):
    email: EmailStr = Field(..., description="Registered email address")
    password: str = Field(..., min_length=1, description="Account password")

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

    model_config = ConfigDict(from_attributes=True)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)
