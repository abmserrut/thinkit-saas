from fastapi import APIRouter, UploadFile, File, Query, HTTPException, Depends
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel
from app.core.config import settings
from app.core.security import get_current_user
from app.core.rate_limit import rate_limit
from app.models.models import Profile
from app.services.multimodal_service import (
    transcribir_audio,
    procesar_y_guardar_imagen,
    extraer_texto_de_archivo,
)

router = APIRouter(prefix="/api/media", tags=["Multimodal & Uploads"])


class OcrRequest(BaseModel):
    image_url: str


@router.post("/upload-audio", dependencies=[Depends(rate_limit("media_audio", 12, 60))])
async def upload_audio(file: UploadFile = File(...), current_user: Profile = Depends(get_current_user)):
    content = await file.read()
    try:
        text = await run_in_threadpool(transcribir_audio, content)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))
    except Exception as err:
        raise HTTPException(status_code=500, detail=f"Error al procesar el audio: {err}")
    return {"transcription": text}


@router.post("/upload-image", dependencies=[Depends(rate_limit("media_image", 12, 60))])
async def upload_image(
    file: UploadFile = File(...),
    ocr: bool = Query(False),
    current_user: Profile = Depends(get_current_user),
):
    content = await file.read()
    try:
        res = await run_in_threadpool(procesar_y_guardar_imagen, content, run_ocr=ocr)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))
    return {
        "image_url": res.get("public_url") or f"{settings.PUBLIC_BASE_URL}/uploads/{res['filename']}",
        "extracted_text": res["extracted_text"],
    }


@router.post("/ocr", dependencies=[Depends(rate_limit("media_ocr", 12, 60))])
async def ocr_existing_image(payload: OcrRequest, current_user: Profile = Depends(get_current_user)):
    try:
        text = await run_in_threadpool(extraer_texto_de_archivo, payload.image_url)
    except ValueError as err:
        raise HTTPException(status_code=404, detail=str(err))
    return {"extracted_text": text}
