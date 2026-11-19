import io
import os
import subprocess
import tempfile
import uuid
import wave
import httpx
from PIL import Image, UnidentifiedImageError
import pytesseract
from app.core.config import settings

UPLOAD_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "uploads"))
os.makedirs(UPLOAD_DIR, exist_ok=True)

_whisper_model = None


def _get_whisper_model():
    global _whisper_model
    if _whisper_model is None:
        from faster_whisper import WhisperModel
        _whisper_model = WhisperModel("base", device="cpu", compute_type="int8")
    return _whisper_model


def _run_ocr(img: Image.Image) -> str:
    try:
        return pytesseract.image_to_string(img, lang="spa+eng").strip()
    except pytesseract.TesseractError:
        try:
            return pytesseract.image_to_string(img, lang="spa").strip()
        except Exception:
            return ""


def transcribir_audio(audio_bytes: bytes) -> str:
    if not audio_bytes or len(audio_bytes) < 100:
        raise ValueError("El audio grabado está vacío. Intenta hablar un par de segundos.")

    if settings.STT_PROVIDER.lower() == "groq":
        if not settings.GROQ_API_KEY:
            raise RuntimeError("GROQ_API_KEY no configurada en el servidor.")
        res = httpx.post(
            "https://api.groq.com/openai/v1/audio/transcriptions",
            headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
            data={"model": settings.GROQ_STT_MODEL},
            files={"file": ("audio.webm", audio_bytes, "audio/webm")},
            timeout=60.0,
        )
        res.raise_for_status()
        text = res.json().get("text", "").strip()
        if not text:
            raise ValueError("No se entendieron palabras claras en el audio. Intenta de nuevo.")
        return text

    import numpy as np
    in_path = None
    wav_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".webm", delete=False) as f_in:
            f_in.write(audio_bytes)
            in_path = f_in.name
        wav_path = f"{in_path}.wav"
        proc = subprocess.run(
            ["ffmpeg", "-y", "-i", in_path, "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", wav_path],
            capture_output=True,
            text=True,
        )
        if proc.returncode != 0:
            raise RuntimeError("No se pudo decodificar el formato de audio del navegador.")

        with wave.open(wav_path, "rb") as wf:
            pcm_bytes = wf.readframes(wf.getnframes())
        audio_np = np.frombuffer(pcm_bytes, dtype=np.int16).astype(np.float32) / 32768.0
        if audio_np.size < 1600:
            raise ValueError("No se detectó voz suficiente. Intenta hablar un poco más cerca del micrófono.")

        segments, _ = _get_whisper_model().transcribe(audio_np, beam_size=5)
        text = " ".join([s.text for s in segments]).strip()
        if not text:
            raise ValueError("No se entendieron palabras claras en el audio. Intenta de nuevo.")
        return text
    finally:
        for p in (in_path, wav_path):
            if p and os.path.exists(p):
                os.remove(p)


def procesar_y_guardar_imagen(image_bytes: bytes, max_bytes: int = 8 * 1024 * 1024, run_ocr: bool = False) -> dict:
    if len(image_bytes) > max_bytes:
        raise ValueError("La imagen supera el límite permitido de 8 MB.")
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
    img.save(filepath, format="WEBP", quality=86, optimize=True)

    extracted_text = _run_ocr(img) if run_ocr else ""
    return {"filename": filename, "extracted_text": extracted_text}


def extraer_texto_de_archivo(image_url: str) -> str:
    safe_name = os.path.basename(image_url.split("?")[0])
    filepath = os.path.join(UPLOAD_DIR, safe_name)
    if not os.path.isfile(filepath):
        raise ValueError("Imagen no encontrada en el servidor.")
    img = Image.open(filepath).convert("RGB")
    return _run_ocr(img)
