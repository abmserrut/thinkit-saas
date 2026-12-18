"""Storage adapter for native short-video uploads.

The public API of this module is intentionally provider-agnostic: the API layer
asks for a signed upload, inspects an object, uploads a poster or deletes keys.
Supabase Storage is the only concrete provider today; Cloudflare R2 can be added
later behind the same ``StorageAdapter`` protocol.
"""

import logging
import uuid
from dataclasses import dataclass, field
from typing import Protocol
from urllib.parse import urlparse

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

ALLOWED_VIDEO_MIME_TYPES = ("video/mp4", "video/webm")
STORAGE_TIMEOUT_SECONDS = 20.0

_VIDEO_EXTENSIONS = {"video/mp4": "mp4", "video/webm": "webm"}
_MP4_BRANDS = frozenset(
    {
        b"isom",
        b"iso2",
        b"iso3",
        b"iso4",
        b"iso5",
        b"iso6",
        b"mp41",
        b"mp42",
        b"avc1",
        b"hvc1",
        b"hev1",
        b"M4V ",
        b"dash",
        b"msdh",
        b"msix",
        b"3gp4",
        b"3gp5",
    }
)
_WEBM_MAGIC = b"\x1a\x45\xdf\xa3"


@dataclass(frozen=True)
class SignedUpload:
    upload_url: str
    public_url: str
    method: str = "PUT"
    headers: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class RemoteObjectInfo:
    size_bytes: int
    header_bytes: bytes
    content_type: str | None = None


class StorageAdapter(Protocol):
    async def create_signed_upload(
        self,
        bucket: str,
        object_key: str,
        content_type: str,
        max_bytes: int,
    ) -> SignedUpload: ...

    async def inspect_object(
        self,
        bucket: str,
        object_key: str,
        max_header_bytes: int = 32,
    ) -> RemoteObjectInfo | None: ...

    async def upload_bytes(
        self,
        bucket: str,
        object_key: str,
        data: bytes,
        content_type: str,
        cache_control: str = "max-age=31536000",
    ) -> str: ...

    async def delete_objects(self, bucket: str, object_keys: list[str]) -> bool: ...


class NullStorageAdapter:
    """Fail-closed adapter used when no storage provider is configured."""

    async def create_signed_upload(
        self,
        bucket: str,
        object_key: str,
        content_type: str,
        max_bytes: int,
    ) -> SignedUpload:
        raise RuntimeError("Video storage is not configured.")

    async def inspect_object(
        self,
        bucket: str,
        object_key: str,
        max_header_bytes: int = 32,
    ) -> RemoteObjectInfo | None:
        return None

    async def upload_bytes(
        self,
        bucket: str,
        object_key: str,
        data: bytes,
        content_type: str,
        cache_control: str = "max-age=31536000",
    ) -> str:
        raise RuntimeError("Video storage is not configured.")

    async def delete_objects(self, bucket: str, object_keys: list[str]) -> bool:
        return False


def _parse_content_range_total(content_range: str) -> int | None:
    """Extract the total size from a ``Content-Range`` header.

    Supabase returns ``bytes 0-31/12345`` for ranged reads. A wildcard total
    (``bytes 0-31/*``) or a malformed header yields ``None``.
    """
    if "/" not in content_range:
        return None
    total = content_range.rsplit("/", 1)[1].strip()
    return int(total) if total.isdigit() else None


class SupabaseStorageAdapter:
    """Minimal Supabase Storage REST client using the service role key."""

    def __init__(self) -> None:
        self._base = settings.SUPABASE_URL.strip().rstrip("/")
        self._key = settings.SUPABASE_SERVICE_KEY.strip()

    def _headers(self, extra: dict[str, str] | None = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self._key}",
            "apikey": self._key,
        }
        if extra:
            headers.update(extra)
        return headers

    def _client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(timeout=STORAGE_TIMEOUT_SECONDS, follow_redirects=False)

    def _resolve_signed_url(self, raw_url: str) -> str:
        """Resolve the relative URL returned by the signed-upload endpoint.

        Supabase may return ``/object/upload/sign/...``, ``/storage/v1/...`` or
        a full URL on the configured project origin. Anything pointing to a
        different host is rejected to avoid leaking the service key.
        """
        clean = (raw_url or "").strip()
        if not clean:
            raise RuntimeError("Storage provider returned an empty signed upload URL.")
        if clean.startswith(("http://", "https://")):
            parsed = urlparse(clean)
            base = urlparse(self._base)
            if parsed.scheme == base.scheme and parsed.netloc == base.netloc:
                return clean
            raise RuntimeError("Storage provider returned an unexpected signed upload host.")
        path = clean if clean.startswith("/") else f"/{clean}"
        if path.startswith("/storage/v1/"):
            return f"{self._base}{path}"
        if path.startswith("/object/"):
            return f"{self._base}/storage/v1{path}"
        raise RuntimeError("Storage provider returned an unsupported signed upload path.")

    async def create_signed_upload(
        self,
        bucket: str,
        object_key: str,
        content_type: str,
        max_bytes: int,
    ) -> SignedUpload:
        url = f"{self._base}/storage/v1/object/upload/sign/{bucket}/{object_key}"
        async with self._client() as client:
            res = await client.post(
                url,
                headers=self._headers({"x-upsert": "false"}),
                json={},
            )
        if res.status_code >= 400:
            logger.warning("Signed upload request failed with status %s.", res.status_code)
            raise RuntimeError("Storage provider rejected the signed upload request.")
        try:
            payload = res.json()
        except ValueError as err:
            raise RuntimeError("Storage provider returned an invalid signed upload payload.") from err
        upload_url = self._resolve_signed_url(str(payload.get("url") or ""))
        return SignedUpload(
            upload_url=upload_url,
            public_url=f"{self._base}/storage/v1/object/public/{bucket}/{object_key}",
            method="PUT",
            headers={
                "content-type": content_type,
                "cache-control": "max-age=31536000",
                "x-upsert": "false",
            },
        )

    async def inspect_object(
        self,
        bucket: str,
        object_key: str,
        max_header_bytes: int = 32,
    ) -> RemoteObjectInfo | None:
        limit = max(1, int(max_header_bytes))
        url = f"{self._base}/storage/v1/object/authenticated/{bucket}/{object_key}"
        async with self._client() as client:
            async with client.stream(
                "GET",
                url,
                headers=self._headers({"Range": f"bytes=0-{limit - 1}"}),
            ) as res:
                if res.status_code in (400, 404):
                    return None
                if res.status_code == 416:
                    total = _parse_content_range_total(res.headers.get("content-range", ""))
                    if total is None or total == 0:
                        return RemoteObjectInfo(
                            size_bytes=0,
                            header_bytes=b"",
                            content_type=res.headers.get("content-type"),
                        )
                if res.status_code >= 400:
                    logger.warning("Object inspection failed with status %s.", res.status_code)
                    raise RuntimeError("Storage provider rejected the object inspection request.")

                header_bytes = b""
                async for chunk in res.aiter_bytes():
                    header_bytes += chunk
                    if len(header_bytes) >= limit:
                        header_bytes = header_bytes[:limit]
                        break

                total = _parse_content_range_total(res.headers.get("content-range", ""))
                if total is None and res.status_code == 200:
                    content_length = res.headers.get("content-length", "")
                    total = int(content_length) if content_length.isdigit() else len(header_bytes)
                return RemoteObjectInfo(
                    size_bytes=total or 0,
                    header_bytes=header_bytes,
                    content_type=res.headers.get("content-type"),
                )

    async def upload_bytes(
        self,
        bucket: str,
        object_key: str,
        data: bytes,
        content_type: str,
        cache_control: str = "max-age=31536000",
    ) -> str:
        url = f"{self._base}/storage/v1/object/{bucket}/{object_key}"
        async with self._client() as client:
            res = await client.post(
                url,
                headers=self._headers(
                    {
                        "Content-Type": content_type,
                        "cache-control": cache_control,
                        "x-upsert": "true",
                    }
                ),
                content=data,
            )
        if res.status_code >= 400:
            logger.warning("Object upload failed with status %s.", res.status_code)
            raise RuntimeError("Storage provider rejected the object upload.")
        return f"{self._base}/storage/v1/object/public/{bucket}/{object_key}"

    async def delete_objects(self, bucket: str, object_keys: list[str]) -> bool:
        keys = [key for key in object_keys if key]
        if not keys:
            return True
        url = f"{self._base}/storage/v1/object/{bucket}"
        try:
            async with self._client() as client:
                res = await client.request(
                    "DELETE",
                    url,
                    headers=self._headers({"Content-Type": "application/json"}),
                    json={"prefixes": keys},
                )
            if res.status_code >= 400:
                logger.warning("Object cleanup failed with status %s.", res.status_code)
                return False
            return True
        except Exception as err:
            logger.warning("Object cleanup request failed: %s", err.__class__.__name__)
            return False


def resolve_storage_provider() -> str:
    provider = settings.STORAGE_PROVIDER.strip().lower()
    if provider == "none":
        return "none"
    if provider in ("auto", "supabase"):
        if settings.SUPABASE_URL.strip() and settings.SUPABASE_SERVICE_KEY.strip():
            return "supabase"
    return "none"


def is_video_storage_enabled() -> bool:
    return resolve_storage_provider() == "supabase"


def get_storage_adapter() -> StorageAdapter:
    if resolve_storage_provider() == "supabase":
        return SupabaseStorageAdapter()
    return NullStorageAdapter()


def get_video_bucket() -> str:
    return settings.SUPABASE_VIDEO_BUCKET.strip() or "thinkit-videos"


def get_video_capabilities() -> dict:
    provider = resolve_storage_provider()
    return {
        "video_enabled": provider == "supabase",
        "provider": provider,
        "max_video_bytes": max(1, settings.MAX_VIDEO_SIZE_MB) * 1024 * 1024,
        "max_video_duration_sec": max(1, settings.MAX_VIDEO_DURATION_SEC),
        "allowed_mime_types": list(ALLOWED_VIDEO_MIME_TYPES),
        "public_only": True,
    }


def build_video_object_key(user_id: uuid.UUID, mime_type: str) -> str:
    extension = _VIDEO_EXTENSIONS.get(mime_type)
    if not extension:
        raise ValueError("Unsupported video MIME type.")
    return f"videos/{user_id}/{uuid.uuid4().hex}.{extension}"


def build_poster_object_key(user_id: uuid.UUID, asset_id: uuid.UUID) -> str:
    return f"posters/{user_id}/{asset_id.hex}.webp"


def validate_video_magic_bytes(header: bytes, declared_mime: str) -> bool:
    """Reject fake uploads by checking the container signature server-side."""
    if declared_mime == "video/mp4":
        return (
            len(header) >= 12
            and header[4:8] == b"ftyp"
            and header[8:12] in _MP4_BRANDS
        )
    if declared_mime == "video/webm":
        return len(header) >= 4 and header[:4] == _WEBM_MAGIC
    return False
