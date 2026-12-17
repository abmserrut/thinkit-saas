import logging
from fastapi import APIRouter, UploadFile, File, Query, HTTPException, Depends
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from app.core.config import settings
from app.core.security import get_current_user
from app.core.rate_limit import rate_limit
from app.models.models import Profile
from app.services.multimodal_service import (
    MAX_AUDIO_BYTES,
    MAX_IMAGE_BYTES,
    transcribir_audio,
    procesar_y_guardar_imagen,
    extraer_texto_de_archivo,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/media", tags=["Multimodal & Uploads"])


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
