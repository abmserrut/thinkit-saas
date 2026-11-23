<div align="center">
  <img src="frontend/public/icon-192.png" alt="Think it Logo" width="96" height="96" />
  <h1>Think it — <em>The way you think</em></h1>
  <p>
    <strong>Red social de pensamientos cotidianos con motor de síntesis IA propio, diario privado, muro anónimo y cruce semántico de ideas.</strong>
  </p>

  <p>
    <a href="#vision-general">Visión</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="#arquitectura">Arquitectura</a> •
    <a href="#funcionalidades">Funcionalidades</a> •
    <a href="#estructura-del-repositorio">Estructura</a> •
    <a href="#desarrollo-local">Instalación</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS_v4-0F172A?style=for-the-badge&logo=tailwind-css&logoColor=38BDF8" alt="Tailwind CSS v4" />
    <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA" />
  </p>
  <p>
    <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/Python_3.12-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
    <img src="https://img.shields.io/badge/PostgreSQL_%2B_pgvector-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL + pgvector" />
    <img src="https://img.shields.io/badge/Ollama_%7C_Qwen_2.5_7B-111827?style=for-the-badge&logo=ollama&logoColor=white" alt="Ollama Qwen 2.5 7B" />
    <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
    <img src="https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=black" alt="Render" />
  </p>
</div>

---

## <a id="vision-general"></a>Visión General

**Think it** acompaña el ciclo completo de una idea cotidiana:
**Piénsalo → Anótalo** *(texto, dictado por voz o lectura OCR de imagen)* **→ Crúzalo** *(con el Banco Think it de 48 chispas vía RAG vectorial, con otro Thinker o con tu historial)* **→ Transfórmalo con IA → Suéltalo** al feed público, al muro anónimo **Espacio Cero Rollo** o a tu diario privado **Daily Think**.

---

## <a id="tech-stack"></a>Tech Stack

<details open>
<summary><strong>Frontend — React 19 + TypeScript + Tailwind v4 + PWA</strong></summary>

| Tecnología | Uso en Think it |
| :--- | :--- |
| **React 19 + TypeScript** | Interfaz modular y tipado estricto en toda la SPA |
| **Tailwind CSS v4** | Sistema visual claro/oscuro (`Warm Canvas` / `Obsidian Ink`) |
| **Vite + PWA** | Empaquetado rápido e instalación nativa en móvil y escritorio |
| **i18n propio (ES / EN)** | Cambio instantáneo de idioma en toda la aplicación |
| **Canvas Crop + Lightbox** | Recorte (`Original`, `4:3`, `1:1`, `16:9`), rotación `90°`, `Fit/Fill` y zoom |

</details>

<details>
<summary><strong>Backend — FastAPI + SQLAlchemy Async + Multimodal</strong></summary>

| Tecnología | Uso en Think it |
| :--- | :--- |
| **FastAPI + `uv`** | API REST asíncrona con validación Pydantic y Rate Limiting |
| **SQLAlchemy Async + `asyncpg`** | Acceso a PostgreSQL/pgvector y consultas de red/feed |
| **JWT + `bcrypt`** | Autenticación segura, privacidad de perfiles y borrado en cascada |
| **Whisper + Pillow + Tesseract** | Transcripción de voz, validación de imágenes y extracción OCR |

</details>

<details>
<summary><strong>Base de Datos e IA — pgvector + QLoRA + Ollama</strong></summary>

| Tecnología | Uso en Think it |
| :--- | :--- |
| **PostgreSQL + `pgvector` (Supabase)** | Almacenamiento relacional e índices HNSW por similitud coseno |
| **Sentence Transformers (384d)** | Embeddings semánticos para cruces y búsqueda en el Banco Think it |
| **Qwen 2.5 7B + Unsloth (QLoRA)** | Entrenamiento fino de formatos de síntesis (`insight`, `action`, `quote`, `question`) |
| **Ollama (`Modelfile`)** | Inferencia optimizada del modelo cuantizado (`q4_k_m`) |

</details>

---

## <a id="arquitectura"></a>Arquitectura

```text
[Cliente Web / PWA en Vercel]
        │  HTTPS (JSON + JWT Bearer + FormData Audio/Imagen)
        ▼
[API FastAPI en Render]
   ├── /api/auth          ──► Registro, Login, Perfil privado (/me)
   ├── /api/thoughts      ──► Feed, Siguiendo, Diario, RAG pgvector (48 chispas)
   ├── /api/interactions  ──► Sparks, Bounces, Neuronas y Follows
   ├── /api/messages      ──► Mensajería directa y compartidos con control de privacidad
   └── /api/media         ──► Whisper (voz), Pillow (imágenes) y Tesseract (OCR)
        │
        ├──► [Ollama / Motor IA]
        └──► [Supabase PostgreSQL 16 + pgvector]
```

---

## <a id="funcionalidades"></a>Funcionalidades

<details>
<summary><strong>Explorar módulos implementados</strong></summary>

* **Compositor Multimodal & Cruces:** Dictado de audio, OCR de imágenes, recorte táctil con presets y cruce semántico con el **Banco Think it (48 chispas)**, **Fellow Thinker** *(pensamientos reales publicados + Modal de Enfoque)* o **Mi Yo Pasado**.
* **Feed Social, Siguiendo & Cero Rollo:** Pestañas `Para Ti` y `Siguiendo` sincronizadas en vivo, buscador en escritorio/móvil/directorio y muro anónimo **Espacio Cero Rollo**.
* **Interacciones & Perfiles:** *Sparks* con vista previa de *Sparkers*, *Bounces*, comentarios (*Neuronas*), red interactiva (`Siguiendo / Thinkers`) y Lightbox con zoom.
* **Daily Think & Inbox:** Diario privado con nivel de energía y estado de ánimo, promoción de notas privadas al feed y mensajería directa entre pensadores.

</details>

---

## <a id="estructura-del-repositorio"></a>Estructura del Repositorio

```text
thinkit-saas/
├── ai_pipeline/      # Notebook QLoRA (Unsloth) y Modelfile de Ollama
├── backend/          # API FastAPI (api, core, data, models, schemas, services)
├── database/         # 01_schema.sql y 02_seed_dataset.sql (48 chispas)
└── frontend/         # SPA React 19 + TypeScript + Tailwind v4 + PWA
```

---

## <a id="desarrollo-local"></a>Desarrollo Local

<details>
<summary><strong>Comandos para levantar Backend y Frontend en local</strong></summary>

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

</details>
