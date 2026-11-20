import uuid
from pydantic import BaseModel, EmailStr, Field
from typing import Optional


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    username: str = Field(min_length=3, max_length=30)
    full_name: str = Field(min_length=2, max_length=80)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None
    cover_url: Optional[str] = None
    role_tag: Optional[str] = None


class SynthesizeRequest(BaseModel):
    thought: str
    cross_source: Optional[str] = None
    cross_quote: Optional[str] = None
    format: str = "insight"


class ThoughtCreate(BaseModel):
    original_thought: str
    mood_tag: str = "💡 Eureka"
    cross_type: str = "none"
    cross_source: Optional[str] = None
    cross_quote: Optional[str] = None
    transformed_output: Optional[str] = None
    output_format: str = "insight"
    image_url: Optional[str] = None
    is_zero_rollo: bool = False
    is_anonymous: bool = False
    is_private: bool = False


class ThoughtUpdate(BaseModel):
    original_thought: Optional[str] = None
    mood_tag: Optional[str] = None
    transformed_output: Optional[str] = None
    is_private: Optional[bool] = None
    is_archived: Optional[bool] = None
    image_url: Optional[str] = None


class NeuronCreate(BaseModel):
    content: str = Field(min_length=1, max_length=600)


class NeuronUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=600)


class DailyReflectionCreate(BaseModel):
    mood: str
    energy_level: int = Field(ge=1, le=10)
    thought_note: str
    closing_reflection: Optional[str] = None


class MessageCreate(BaseModel):
    receiver_id: uuid.UUID
    content: str = Field(default="", max_length=1500)
    shared_thought_id: Optional[uuid.UUID] = None