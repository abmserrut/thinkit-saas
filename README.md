# Think it — The way you think

Red social de pensamientos cotidianos (*"The way you think"*) con motor de síntesis IA propio, Diario privado (*Daily Think*), muro anónimo (*Espacio Cero Rollo*), mensajería directa y cruce semántico de ideas.

## Arquitectura y Stack

- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4 + PWA instalable + i18n completo (ES / EN).
  - Editor multimodal (texto, dictado por voz, OCR de imagen), recorte/rotación de imágenes (`Original`, `4:3`, `1:1`, `16:9`, `Fit/Fill`), Lightbox con zoom y modal de enfoque para cruces.
  - Cruce con **Banco Think it** (48 chispas curadas), **Fellow Thinker** (pensamientos reales publicados) o historial propio (*Mi Yo Pasado*).
  - Perfiles con red interactiva (`Siguiendo / Thinkers`), vista previa de *Sparkers* por publicación y buscador en feed/directorio.
- **Backend (`backend/`)**: FastAPI + `uv` + SQLAlchemy Async + `asyncpg` + JWT (`bcrypt`) + Rate Limiting.
  - Endpoints para autenticación, pensamientos, diario privado, mensajería directa, interacciones (`sparks`, `bounces`, `neurons`, `follows`), red de usuarios y procesamiento multimodal (Whisper / Pillow / Tesseract).
- **Base de Datos (`database/`)**: PostgreSQL + `pgvector` (búsqueda vectorial coseno e índices HNSW) en Supabase.
- **Pipeline IA (`ai_pipeline/`)**: Fine-tuning QLoRA sobre `Qwen2.5-7B-Instruct` con Unsloth (`notebooks/thinkit_ai_pipeline.ipynb`) e inferencia vía Ollama (`Modelfile`).

## Estructura del Repositorio

```text
thinkit-saas/
├── ai_pipeline/      # Notebook QLoRA (Unsloth) y Modelfile de Ollama
├── backend/          # API FastAPI (api, core, data, models, schemas, services)
├── database/         # 01_schema.sql y 02_seed_dataset.sql (48 chispas)
└── frontend/         # SPA React 19 + TypeScript + Tailwind v4 + PWA
```

## Desarrollo Local

### Backend
```bash
cd backend
cp .env.example .env   # Configurar DATABASE_URL, JWT_SECRET y OLLAMA_URL
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Verificación de compilación
```bash
cd frontend
npx tsc --noEmit && npm run build
```
