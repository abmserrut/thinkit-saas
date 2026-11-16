from fastapi import APIRouter, UploadFile, File, Query, HTTPException, Depends
from fastapi.concurrency import run_in_threadpool
from app.core.config import settings
from app.core.security import get_current_user
from app.models.models import Profile
from app.services.multimodal_service import transcribir_audio, procesar_y_guardar_imagen

router = APIRouter(prefix="/api/media", tags=["Multimodal & Uploads"])


@router.post("/upload-audio")
async def upload_audio(file: UploadFile = File(...), current_user: Profile = Depends(get_current_user)):
    content = await file.read()
    text = await run_in_threadpool(transcribir_audio, content)
    return {"transcription": text}


@router.post("/upload-image")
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
        "image_url": f"{settings.PUBLIC_BASE_URL}/uploads/{res['filename']}",
        "extracted_text": res["extracted_text"],
    }