import io
import logging
import uuid
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, UploadFile, File, Query, HTTPException, Depends, status
from fastapi.concurrency import run_in_threadpool
from PIL import Image
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.rate_limit import rate_limit, user_rate_limit
from app.models.models import MediaAsset, Profile
from app.schemas.schemas import VideoUploadRequest
from app.services import multimodal_service
from app.services.multimodal_service import (
    MAX_AUDIO_BYTES,
    MAX_IMAGE_BYTES,
    transcribir_audio,
    procesar_y_guardar_imagen,
    extraer_texto_de_archivo,
)
from app.services.storage_service import (
    build_poster_object_key,
    build_video_object_key,
    get_storage_adapter,
    get_video_bucket,
    get_video_capabilities,
    is_video_storage_enabled,
    resolve_storage_provider,
    validate_video_magic_bytes,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/media", tags=["Multimodal & Uploads"])

MAX_VIDEO_POSTER_BYTES = 1 * 1024 * 1024
ACTIVE_VIDEO_STATUSES = ("pending", "ready", "attached")
PENDING_VIDEO_TTL = timedelta(minutes=30)
READY_VIDEO_TTL = timedelta(hours=2)


class OcrRequest(BaseModel):
    image_url: str = Field(min_length=1, max_length=2000)


async def _read_limited(file: UploadFile, max_bytes: int, label: str) -> bytes:
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(1024 * 1024)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(status_code=413, detail=f"El archivo de {label} excede el límite máximo permitido.")
        chunks.append(chunk)
    return b"".join(chunks)


@router.post("/upload-audio", dependencies=[Depends(rate_limit("media_audio", 12, 60))])
async def upload_audio(file: UploadFile = File(...), current_user: Profile = Depends(get_current_user)):
    content = await _read_limited(file, MAX_AUDIO_BYTES, "audio")
    try:
        text = await run_in_threadpool(transcribir_audio, content)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err)) from err
    except Exception as err:
        logger.exception("Error procesando audio")
        raise HTTPException(status_code=500, detail="Error interno al procesar el audio.") from err
    return {"transcription": text}


@router.post("/upload-image", dependencies=[Depends(rate_limit("media_image", 12, 60))])
async def upload_image(
    file: UploadFile = File(...),
    ocr: bool = Query(False),
    current_user: Profile = Depends(get_current_user),
):
    content = await _read_limited(file, MAX_IMAGE_BYTES, "imagen")
    try:
        res = await run_in_threadpool(procesar_y_guardar_imagen, content, run_ocr=ocr)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err)) from err
    except Exception as err:
        logger.exception("Error procesando imagen")
        raise HTTPException(status_code=500, detail="Error interno al procesar la imagen.") from err
    return {
        "image_url": res.get("public_url") or f"{settings.PUBLIC_BASE_URL}/uploads/{res['filename']}",
        "extracted_text": res["extracted_text"],
    }


@router.post("/ocr", dependencies=[Depends(rate_limit("media_ocr", 12, 60))])
async def ocr_existing_image(payload: OcrRequest, current_user: Profile = Depends(get_current_user)):
    try:
        text = await run_in_threadpool(extraer_texto_de_archivo, payload.image_url)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err)) from err
    except Exception as err:
        logger.exception("Error ejecutando OCR")
        raise HTTPException(status_code=500, detail="Error interno al leer la imagen.") from err
    return {"extracted_text": text}


def _video_limits() -> tuple[int, int]:
    max_bytes = max(1, settings.MAX_VIDEO_SIZE_MB) * 1024 * 1024
    max_duration = max(1, settings.MAX_VIDEO_DURATION_SEC)
    return max_bytes, max_duration


def _asset_object_keys(asset: MediaAsset) -> list[str]:
    return [key for key in (asset.object_key, asset.poster_key) if key]


async def _delete_remote_assets(assets: list[MediaAsset]) -> None:
    if not assets:
        return
    adapter = get_storage_adapter()
    keys_by_bucket: dict[str, list[str]] = {}
    for asset in assets:
        keys = _asset_object_keys(asset)
        if keys:
            keys_by_bucket.setdefault(asset.bucket, []).extend(keys)
    for bucket, keys in keys_by_bucket.items():
        await adapter.delete_objects(bucket, keys)


async def _cleanup_expired_video_assets(db: AsyncSession, now: datetime) -> None:
    pending_cutoff = now - PENDING_VIDEO_TTL
    ready_cutoff = now - READY_VIDEO_TTL
    expired = (
        await db.execute(
            select(MediaAsset)
            .where(
                MediaAsset.status.in_(("pending", "ready")),
                MediaAsset.thought_id.is_(None),
                or_(
                    and_(MediaAsset.status == "pending", MediaAsset.created_at < pending_cutoff),
                    and_(MediaAsset.status == "ready", MediaAsset.created_at < ready_cutoff),
                ),
            )
            .order_by(MediaAsset.created_at)
            .limit(20)
        )
    ).scalars().all()
    if not expired:
        return
    for asset in expired:
        asset.status = "deleted"
        asset.updated_at = now
    await db.commit()
    await _delete_remote_assets(list(expired))


def _build_poster_webp(image_bytes: bytes) -> bytes:
    img = multimodal_service._decode_safe_image(image_bytes)
    if img.width > 1280:
        ratio = 1280 / float(img.width)
        img = img.resize((1280, max(1, int(float(img.height) * ratio))), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=82, optimize=True)
    return buf.getvalue()


@router.get("/capabilities")
async def get_media_capabilities():
    return get_video_capabilities()


@router.post(
    "/video/upload-url",
    dependencies=[
        Depends(user_rate_limit("media_video_init_10m", 3, 600)),
        Depends(user_rate_limit("media_video_init_day", 10, 86400)),
    ],
)
async def create_video_upload_url(
    payload: VideoUploadRequest,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not is_video_storage_enabled():
        raise HTTPException(status_code=503, detail="La subida de videos no está disponible todavía.")

    max_video_bytes, max_duration_sec = _video_limits()
    max_video_mb = max_video_bytes // (1024 * 1024)
    if payload.size_bytes > max_video_bytes:
        raise HTTPException(status_code=413, detail=f"El video excede el límite de {max_video_mb} MB.")
    if payload.duration_sec is not None and payload.duration_sec > max_duration_sec:
        raise HTTPException(status_code=400, detail=f"El video excede el límite de {max_duration_sec} segundos.")

    now = datetime.now(timezone.utc)
    await _cleanup_expired_video_assets(db, now)

    user_row = (
        await db.execute(
            select(
                func.count(MediaAsset.id),
                func.coalesce(func.sum(MediaAsset.size_bytes), 0),
            ).where(
                MediaAsset.user_id == current_user.id,
                MediaAsset.status.in_(ACTIVE_VIDEO_STATUSES),
            )
        )
    ).first()
    user_count = int(user_row[0] or 0) if user_row else 0
    user_bytes = int(user_row[1] or 0) if user_row else 0
    if user_count >= max(1, settings.MAX_VIDEOS_PER_USER):
        raise HTTPException(status_code=413, detail="Alcanzaste el límite de videos por usuario.")
    user_quota_bytes = max(1, settings.MAX_VIDEO_USER_QUOTA_MB) * 1024 * 1024
    if user_bytes + payload.size_bytes > user_quota_bytes:
        raise HTTPException(status_code=413, detail="Alcanzaste tu cuota de almacenamiento de videos.")

    global_bytes = int(
        (
            await db.execute(
                select(func.coalesce(func.sum(MediaAsset.size_bytes), 0)).where(
                    MediaAsset.status.in_(ACTIVE_VIDEO_STATUSES)
                )
            )
        ).scalar()
        or 0
    )
    global_quota_bytes = max(1, settings.MAX_VIDEO_GLOBAL_QUOTA_MB) * 1024 * 1024
    if global_bytes + payload.size_bytes > global_quota_bytes:
        raise HTTPException(status_code=507, detail="La cuota global de videos está llena. Intenta más tarde.")

    bucket = get_video_bucket()
    provider = resolve_storage_provider()
    asset_id = uuid.uuid4()
    object_key = build_video_object_key(current_user.id, payload.mime_type)
    asset = MediaAsset(
        id=asset_id,
        user_id=current_user.id,
        kind="video",
        provider=provider,
        bucket=bucket,
        object_key=object_key,
        mime_type=payload.mime_type,
        size_bytes=payload.size_bytes,
        duration_sec=payload.duration_sec,
        public_url="",
        status="pending",
        created_at=now,
        updated_at=now,
    )
    db.add(asset)
    adapter = get_storage_adapter()
    try:
        signed = await adapter.create_signed_upload(bucket, object_key, payload.mime_type, max_video_bytes)
    except Exception as err:
        await db.rollback()
        logger.warning("Signed video upload failed: %s", err.__class__.__name__)
        raise HTTPException(status_code=502, detail="No se pudo preparar la subida del video.") from err

    asset.public_url = signed.public_url
    await db.commit()
    return {
        "asset_id": str(asset.id),
        "upload_url": signed.upload_url,
        "method": signed.method,
        "headers": signed.headers,
        "public_url": signed.public_url,
        "max_bytes": max_video_bytes,
        "expires_in_sec": 120,
    }


@router.post("/video/{asset_id}/complete", dependencies=[Depends(user_rate_limit("media_video_complete", 15, 600))])
async def complete_video_upload(
    asset_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not is_video_storage_enabled():
        raise HTTPException(status_code=503, detail="La subida de videos no está disponible todavía.")

    asset = (await db.execute(select(MediaAsset).where(MediaAsset.id == asset_id))).scalar_one_or_none()
    if not asset or asset.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Video no encontrado.")

    if asset.status == "ready":
        return {
            "asset_id": str(asset.id),
            "video_url": asset.public_url,
            "poster_url": asset.poster_url,
            "duration_sec": asset.duration_sec,
            "status": "ready",
        }
    if asset.status != "pending":
        raise HTTPException(status_code=409, detail="El video no está pendiente de confirmación.")

    max_video_bytes, _ = _video_limits()
    adapter = get_storage_adapter()
    try:
        info = await adapter.inspect_object(asset.bucket, asset.object_key, max_header_bytes=32)
    except Exception as err:
        logger.warning("Video inspection failed: %s", err.__class__.__name__)
        raise HTTPException(status_code=502, detail="No se pudo verificar el video subido.") from err

    if info is None:
        raise HTTPException(status_code=400, detail="El video no se encontró en el almacenamiento.")
    if (
        info.size_bytes <= 0
        or info.size_bytes > max_video_bytes
        or not validate_video_magic_bytes(info.header_bytes, asset.mime_type)
    ):
        asset.status = "deleted"
        asset.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await _delete_remote_assets([asset])
        raise HTTPException(status_code=400, detail="El archivo no es un video válido o excede el límite permitido.")

    asset.size_bytes = info.size_bytes
    asset.status = "ready"
    asset.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return {
        "asset_id": str(asset.id),
        "video_url": asset.public_url,
        "poster_url": asset.poster_url,
        "duration_sec": asset.duration_sec,
        "status": "ready",
    }


@router.post("/video/{asset_id}/poster", dependencies=[Depends(user_rate_limit("media_video_poster", 15, 600))])
async def upload_video_poster(
    asset_id: uuid.UUID,
    file: UploadFile = File(...),
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not is_video_storage_enabled():
        raise HTTPException(status_code=503, detail="La subida de videos no está disponible todavía.")

    content = await _read_limited(file, MAX_VIDEO_POSTER_BYTES, "portada")

    asset = (await db.execute(select(MediaAsset).where(MediaAsset.id == asset_id))).scalar_one_or_none()
    if not asset or asset.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Video no encontrado.")
    if asset.status not in ("pending", "ready"):
        raise HTTPException(status_code=409, detail="El video no admite una portada en su estado actual.")

    try:
        webp_bytes = await run_in_threadpool(_build_poster_webp, content)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err)) from err
    except Exception as err:
        logger.exception("Error generando la portada del video")
        raise HTTPException(status_code=500, detail="Error interno al procesar la portada.") from err

    poster_key = build_poster_object_key(current_user.id, asset.id)
    adapter = get_storage_adapter()
    try:
        poster_url = await adapter.upload_bytes(asset.bucket, poster_key, webp_bytes, "image/webp")
    except Exception as err:
        logger.warning("Poster upload failed: %s", err.__class__.__name__)
        raise HTTPException(status_code=502, detail="No se pudo guardar la portada del video.") from err

    asset.poster_key = poster_key
    asset.poster_url = poster_url
    asset.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return {"poster_url": poster_url}


@router.delete("/video/{asset_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(user_rate_limit("media_video_delete", 20, 600))])
async def delete_video_asset(
    asset_id: uuid.UUID,
    current_user: Profile = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    asset = (await db.execute(select(MediaAsset).where(MediaAsset.id == asset_id))).scalar_one_or_none()
    if not asset or asset.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Video no encontrado.")
    if asset.status == "attached":
        raise HTTPException(status_code=409, detail="Quita el video del pensamiento antes de eliminarlo.")
    if asset.status != "deleted":
        asset.status = "deleted"
        asset.updated_at = datetime.now(timezone.utc)
        await db.commit()
        await _delete_remote_assets([asset])
