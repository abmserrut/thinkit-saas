import posixpath
import re
from typing import Literal, Optional
from urllib.parse import urlparse
import uuid
from pydantic import BaseModel, EmailStr, Field, field_validator

ALLOWED_BRAND_AVATAR_PATHS = frozenset({
    "/avatars/mr-neurona.svg",
    "/avatars/lady-spark.svg",
    "/avatars/mr-nodo.svg",
    "/avatars/mr-brain.svg",
    "/avatars/lady-think.svg",
    "/avatars/angry-thought.svg",
})
_SAFE_UPLOAD_PATH_RE = re.compile(r"^/uploads/[A-Za-z0-9._/-]+$")
_SAFE_RASTER_DATA_RE = re.compile(r"^data:image/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$")
_CONTROL_OR_WS_RE = re.compile(r"[\s\x00-\x1f\x7f]")


def _validate_safe_media_url(v: Optional[str], allow_brand_avatar: bool = False) -> Optional[str]:
    if v is None:
        return None
    clean = v.strip()
    if not clean:
        return ""
    if _CONTROL_OR_WS_RE.search(clean) or "\\" in clean:
        raise ValueError("URL de imagen no válida.")
    if allow_brand_avatar and clean in ALLOWED_BRAND_AVATAR_PATHS:
        return clean
    if clean.startswith("/uploads/"):
        if "//" not in clean and _SAFE_UPLOAD_PATH_RE.fullmatch(clean):
            normalized = posixpath.normpath(clean)
            if normalized.startswith("/uploads/") and ".." not in clean.split("/"):
                return clean
        raise ValueError("Ruta de imagen local no válida.")
    if clean.lower().startswith("data:image/"):
        if _SAFE_RASTER_DATA_RE.fullmatch(clean):
            return clean
        raise ValueError("Formato de imagen embebida no permitido.")
    parsed = urlparse(clean)
    if parsed.scheme in ("https", "http") and parsed.hostname and not parsed.username and not parsed.password:
        return clean
    raise ValueError("Formato o esquema de URL de imagen no válido.")


def _validate_password_bytes(v: str) -> str:
    if len(v.encode("utf-8")) > 72:
        raise ValueError("La contraseña supera los 72 bytes permitidos.")
    return v


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    username: str = Field(min_length=3, max_length=30)
    full_name: str = Field(min_length=2, max_length=80)
    lang: Literal["es", "en"] = "es"

    @field_validator("password")
    @classmethod
    def check_password_bytes(cls, v: str) -> str:
        return _validate_password_bytes(v)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class EmailActionRequest(BaseModel):
    email: EmailStr
    lang: Literal["es", "en"] = "es"


class VerifyEmailRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    new_password: str = Field(min_length=8, max_length=72)

    @field_validator("new_password")
    @classmethod
    def check_new_password_bytes(cls, v: str) -> str:
        return _validate_password_bytes(v)


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    bio: Optional[str] = Field(default=None, max_length=400)
    avatar_url: Optional[str] = Field(default=None, max_length=4000)
    cover_url: Optional[str] = Field(default=None, max_length=2000)
    role_tag: Optional[str] = Field(default=None, max_length=40)

    @field_validator("avatar_url")
    @classmethod
    def check_avatar(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_media_url(v, allow_brand_avatar=True)

    @field_validator("cover_url")
    @classmethod
    def check_cover(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_media_url(v, allow_brand_avatar=False)


class SynthesizeRequest(BaseModel):
    thought: str = Field(min_length=1, max_length=2500)
    cross_source: Optional[str] = Field(default=None, max_length=200)
    cross_quote: Optional[str] = Field(default=None, max_length=1500)
    format: str = Field(default="insight", max_length=32)
    lang: Optional[Literal["es", "en"]] = None


class VideoUploadRequest(BaseModel):
    mime_type: Literal["video/mp4", "video/webm"]
    size_bytes: int = Field(gt=0)
    duration_sec: Optional[int] = Field(default=None, ge=1)


class ThoughtCreate(BaseModel):
    original_thought: str = Field(min_length=1, max_length=2500)
    mood_tag: str = Field(default="💡 Eureka", max_length=60)
    cross_type: str = Field(default="none", max_length=32)
    cross_source: Optional[str] = Field(default=None, max_length=200)
    cross_quote: Optional[str] = Field(default=None, max_length=1500)
    transformed_output: Optional[str] = Field(default=None, max_length=4000)
    output_format: str = Field(default="insight", max_length=32)
    image_url: Optional[str] = Field(default=None, max_length=2000)
    video_asset_id: Optional[uuid.UUID] = None
    is_zero_rollo: bool = False
    is_anonymous: bool = False
    is_private: bool = False

    @field_validator("image_url")
    @classmethod
    def check_image(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_media_url(v, allow_brand_avatar=False)


class ThoughtUpdate(BaseModel):
    original_thought: Optional[str] = Field(default=None, min_length=1, max_length=2500)
    mood_tag: Optional[str] = Field(default=None, max_length=60)
    transformed_output: Optional[str] = Field(default=None, max_length=4000)
    is_private: Optional[bool] = None
    is_archived: Optional[bool] = None
    image_url: Optional[str] = Field(default=None, max_length=2000)
    remove_video: Optional[bool] = None

    @field_validator("image_url")
    @classmethod
    def check_image(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_media_url(v, allow_brand_avatar=False)


class NeuronCreate(BaseModel):
    content: str = Field(min_length=1, max_length=600)


class NeuronUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=600)


class DailyReflectionCreate(BaseModel):
    mood: str = Field(min_length=1, max_length=60)
    energy_level: int = Field(ge=1, le=10)
    thought_note: str = Field(min_length=1, max_length=4000)
    closing_reflection: Optional[str] = Field(default=None, max_length=1500)


class MessageCreate(BaseModel):
    receiver_id: uuid.UUID
    content: str = Field(default="", max_length=1500)
    shared_thought_id: Optional[uuid.UUID] = None


class ReportCreate(BaseModel):
    target_type: Literal["thought", "neuron", "user"]
    target_id: uuid.UUID
    reason: Literal["harassment", "spam", "hate", "self_harm", "impersonation", "other"]
    details: str = Field(default="", max_length=1000)


class FeedbackCreate(BaseModel):
    category: Literal["bug", "idea", "ux", "privacy", "contact", "other"]
    subject: str = Field(default="", max_length=140)
    message: str = Field(min_length=5, max_length=3000)
    contact_email: Optional[EmailStr] = None
    page_path: str = Field(default="", max_length=200)
    lang: Literal["es", "en"] = "es"

    @field_validator("contact_email", mode="before")
    @classmethod
    def normalize_empty_email(cls, v):
        if isinstance(v, str) and not v.strip():
            return None
        return v.strip() if isinstance(v, str) else v

    @field_validator("subject", "page_path", mode="before")
    @classmethod
    def strip_optional_text(cls, v):
        if v is None:
            return ""
        return v.strip() if isinstance(v, str) else v

    @field_validator("message")
    @classmethod
    def check_message_not_blank(cls, v: str) -> str:
        clean = v.strip()
        if len(clean) < 5:
            raise ValueError("Message must be at least 5 characters.")
        return clean
