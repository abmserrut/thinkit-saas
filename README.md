<div align="center">
  <img src=".github/assets/hero-dark.svg" alt="Think it — The way you think" width="100%" />
  <br/><br/>
  <p><strong>A calm bilingual AI social platform to share everyday thoughts, cross ideas with other thinkers like neurons, and synthesize perspectives with Think it AI—without outrage algorithms.</strong></p>
  <p>
    <a href="https://thinkit-saas.vercel.app/"><strong>Launch Live App</strong></a> ·
    <a href="#install-pwa"><strong>Install PWA</strong></a> ·
    <a href="#architecture"><strong>Architecture</strong></a> ·
    <a href="README.es.md"><strong>🇪🇸 Español</strong></a>
  </p>
  <br/>
  <p>
    <img src=".github/assets/tech/react.svg" alt="React 19" width="156" height="34" />&nbsp;&nbsp;<img src=".github/assets/tech/typescript.svg" alt="TypeScript" width="156" height="34" />&nbsp;&nbsp;<img src=".github/assets/tech/tailwind.svg" alt="Tailwind CSS v4" width="156" height="34" />&nbsp;&nbsp;<img src=".github/assets/tech/vite.svg" alt="Vite PWA" width="156" height="34" />
  </p>
  <p>
    <img src=".github/assets/tech/fastapi.svg" alt="FastAPI" width="156" height="34" />&nbsp;&nbsp;<img src=".github/assets/tech/python.svg" alt="Python 3.12" width="156" height="34" />&nbsp;&nbsp;<img src=".github/assets/tech/postgres.svg" alt="PostgreSQL" width="156" height="34" />&nbsp;&nbsp;<img src=".github/assets/tech/pgvector.svg" alt="pgvector RAG" width="156" height="34" />
  </p>
  <p>
    <img src=".github/assets/tech/ollama.svg" alt="Ollama & Qwen 2.5" width="156" height="34" />&nbsp;&nbsp;<img src=".github/assets/tech/supabase.svg" alt="Supabase" width="156" height="34" />&nbsp;&nbsp;<img src=".github/assets/tech/cloud.svg" alt="Vercel & Render" width="156" height="34" />&nbsp;&nbsp;<a href="LICENSE"><img src=".github/assets/tech/mit.svg" alt="MIT License" width="156" height="34" /></a>
  </p>
</div>

<p align="center"><img src=".github/assets/divider-thinkit.svg" width="100%" height="4" alt="Divider" /></p>

## Product Demo & Screenshots

> **Think it** (*"The way you think"*) turns everyday reflections into clarity—without noise, outrage algorithms, or superficial metrics.

### Narrated Product Walkthrough (EN)


https://github.com/user-attachments/assets/b3db4d09-bbde-4eb7-9f65-a30f3d69a496





<p align="center"><img src=".github/assets/divider-thinkit.svg" width="100%" height="4" alt="Divider" /></p>

### Full Product & AI Crosses Walkthrough

https://github.com/user-attachments/assets/322e2bf9-560f-41e7-8329-1232dd988b93

<p align="center"><img src=".github/assets/divider-thinkit.svg" width="100%" height="4" alt="Divider" /></p>

<p align="center">
  <img src=".github/assets/screenshots/thinkit-showcase.webp" alt="Think it interactive walkthrough" width="900" />
</p>

<p align="center"><img src=".github/assets/divider-thinkit.svg" width="100%" height="4" alt="Divider" /></p>

## Core Experience & Think it AI

1. **Think** -> **Capture** (text, voice transcription, or image OCR + interactive cropper)
2. **Cross** with the **Think it Bank** (semantic `pgvector` HNSW), a **Fellow Thinker**, or **My Past Self**
3. **Transform with AI** across 5 lenses (`Perspective Spark`, `Critical Contrast`, `Micro-Steps`, `Synthesis Quote`, `Open Question`)
4. **Release** to the Social Feed, anonymous **Zero Fluff Space**, private **Daily Think** journal, or **1-on-1 DMs**

<p align="center"><img src=".github/assets/divider-thinkit.svg" width="100%" height="4" alt="Divider" /></p>

## <a id="install-pwa"></a>Live Web App & Installable PWA

Access **[thinkit-saas.vercel.app](https://thinkit-saas.vercel.app/)** or install via Chrome, Edge, or Safari (*Add to Home Screen / Dock*).
<p align="center"><img src=".github/assets/divider-thinkit.svg" width="100%" height="4" alt="Divider" /></p>

## <a id="architecture"></a>System Architecture & Engineering Rigor

- **3-Layer Decoupled Deployment:** React 19 + TypeScript PWA (`Vercel`) -> Async FastAPI (`Render`) -> PostgreSQL 16 + `pgvector` + Storage (`Supabase`).
- **Dual Cloud / Local AI Parity:** Unified `AI_PROVIDER` routing between **Groq** cloud inference and **QLoRA fine-tuned Qwen 2.5 7B** (`q4_k_m.gguf`) running on **Ollama**. *(Note: `pgvector` embeddings power semantic search over `idea_dataset` when `EMBEDDING_PROVIDER` is `hf` or `local`, with lexical `lite` fallback; `thoughts.embedding` is stored when enabled and is not yet queried.)*
- **Database & Security Isolation:** PgBouncer-compatible async pooling (`statement_cache_size=0`), JWT + **Argon2id** (`pwdlib`, transparent legacy `bcrypt` upgrade), Supabase RLS migrations (`database/01..10`), server-enforced `is_demo` restrictions, sliding-window rate limiting, allowlisted media URLs, and CSP/security headers on Vercel.
- **Verification & CI:** Automated GitHub Actions (`.github/workflows/ci.yml`) running `ruff`, `pytest`, PostgreSQL 16 + `pgvector` SQL/RLS/smoke checks, `oxlint`, strict `tsc --noEmit`, `vitest`, a `dist < 5 MB` budget, and a non-root Docker verification job.
<p align="center"><img src=".github/assets/divider-thinkit.svg" width="100%" height="4" alt="Divider" /></p>

## Local Development

Backend (`FastAPI` + `uv`):

    cd backend && cp .env.example .env && uv sync  # add --extra local-ai for local Whisper & embeddings
    uv run ruff check app tests && uv run pytest -q
    uv run uvicorn app.main:app --reload --port 8000

Frontend (`Vite` + `React 19`):

    cd frontend && npm install && npm run dev
    npm run check  # oxlint + tsc --noEmit + vitest + vite build

## Documentation

- [Master Guide (English)](docs/MASTER_GUIDE.md) — phased stabilization, hardening, CI/CD, and launch log.
- [Guía Maestra (Español)](docs/GUIA_MAESTRA.md) — source of truth in Spanish.

## Acknowledgments

Think it is designed, reviewed, tested, and maintained by **Abraham Moreno**. Planning, code reviews, audits, and implementation workflows were supported by AI tooling including **Google Gemini** (AI Studio), **DeepSeek** (OpenCode), **Claude**, and **Qwen**.

---

Built by **Abraham Moreno** · [LinkedIn](https://www.linkedin.com/in/abraham-moreno-dev/) · [GitHub](https://github.com/abmserrut) · [MIT License](LICENSE)
