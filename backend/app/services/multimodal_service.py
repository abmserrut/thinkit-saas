import io
import os
import uuid
import tempfile
from PIL import Image, UnidentifiedImageError
import pytesseract
from faster_whisper import WhisperModel

UPLOAD_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "uploads"))
os.makedirs(UPLOAD_DIR, exist_ok=True)

whisper_model = WhisperModel("base", device="cpu", compute_type="int8")


def transcribir_audio(audio_bytes: bytes) -> str:
    with tempfile.NamedTemporaryFile(suffix=".webm", delete=True) as temp:
        temp.write(audio_bytes)
        temp.flush()
        segments, _ = whisper_model.transcribe(temp.name)
        return " ".join([s.text for s in segments]).strip()


def procesar_y_guardar_imagen(image_bytes: bytes, max_bytes: int = 6 * 1024 * 1024, run_ocr: bool = False) -> dict:
    if len(image_bytes) > max_bytes:
        raise ValueError("La imagen supera el límite permitido de 6 MB.")
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img.verify()
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, Exception):
        raise ValueError("Archivo inválido: solo se aceptan imágenes PNG, JPG, JPEG o WEBP válidas.")

    if img.width > 1600:
        ratio = 1600 / float(img.width)
        img = img.resize((1600, int(float(img.height) * ratio)), Image.Resampling.LANCZOS)

    filename = f"{uuid.uuid4().hex}.webp"
    filepath = os.path.join(UPLOAD_DIR, filename)
    img.save(filepath, format="WEBP", quality=85, optimize=True)

    extracted_text = pytesseract.image_to_string(img, lang="spa+eng").strip() if run_ocr else ""
    return {"filename": filename, "extracted_text": extracted_text}