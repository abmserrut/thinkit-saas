---
name: thinkit-lifecycle
description: End-to-end architecture, security, bug-prevention, and release playbook for Think it (React + FastAPI + Supabase). Use when planning features, migrating schemas, hardening auth/privacy, polishing mobile/PWA UX, or shipping releases.
---
# Think it Engineering & Release Playbook

## 1. Stack & Topology
- **Frontend (`frontend/`):** React 19, TS, Vite, Tailwind v4, PWA SW (excludes `/api` & `/uploads`), ES/EN `I18nContext` -> **Vercel** (`vercel.json`).
- **Backend (`backend/`):** FastAPI, `uv`, SQLAlchemy async, SQL files in `database/` -> **Render** (`backend/Dockerfile`).
- **Data & AI:** Supabase PostgreSQL (`pgvector` HNSW) + Supabase Storage; dual AI (Groq/HF cloud or local Ollama `thinkit-ai`).

## 2. Iterative Delivery Lifecycle
Follow this order on every feature or SaaS iteration:
1. **Contract & DB First:** Write idempotent SQL (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`) in `database/0N_*.sql`, apply to Supabase, and mirror columns in `backend/app/models/models.py` + `schemas/schemas.py`.
2. **Backend Enforcement:** Never trust client flags. Enforce auth, privacy (`include_email=False`), rate limits (`deque` + `monotonic`), and `is_demo` isolation (`401` login/JWT, `403` DMs) on the server.
3. **Frontend Parity:** Update `types/index.ts`, `thinkItService.ts` normalizers, and ES/EN `I18nContext` together. Test Desktop, Mobile, and PWA viewports.
4. **Verify & Ship:** Run backend `pytest` + frontend `tsc` & `build`, push to `main`, and verify live health via `webcmd`.

## 3. Hard-Won Lessons & Bug Prevention
- **PgBouncer + asyncpg:** Keep `statement_cache_size=0` to avoid prepared-statement crashes on Supabase pooler.
- **bcrypt 72-Byte Cap:** Validate/bound password byte length before hashing.
- **Silent Flag Drops in UI:** Adding a field in FastAPI (`isDemo`, `roleTag`) fails silently in React unless `thinkItService.ts:normalizeUser` explicitly maps it. Always check normalizers end-to-end.
- **Async Inbox Race Condition:** Background `loadThreads` can overwrite a newly selected DM target; guard active selection with a `useRef` (`selectedUserIdRef`).
- **Anonymous & Demo Isolation:** Strip `author` (`isDemo: False`) and demo metrics when `is_anonymous` is true; exclude `is_demo` users from DM thread queries and block private-thought DM previews.
- **Mobile/PWA Layout & Popovers:** Prevent horizontal overflow (`dark` body bg, responsive spacing) and avoid clipped inline menus (`EmojiPickerButton`, `DemoAvatarWrap` fixed bottom popover on mobile).
- **Neutral UI Polish:** Keep illustrative `Demo` badges calm (cool slate/indigo) rather than alarming red/amber, and avoid crowding dense sidebars.

## 4. AI Training, Model Scaling & Think it Bank
- **Colab QLoRA -> GGUF (`ai_pipeline/`):** Curate dialogues in `datasets/`, fine-tune Qwen base via QLoRA in Google Colab (`notebooks/`), merge adapters, and export quantized **`q4_k_m` `.gguf`** (`models/thinkit-qwen-q4.gguf`).
- **Ollama Modelfile:** Package `.gguf` with ChatML (`<|im_start|>`) template, `repeat_penalty 1.22`, `temperature 0.85`, `num_ctx 4096`, and anti-cliché dialectical `SYSTEM` prompt.
- **Cloud Parity (`AI_PROVIDER=groq`):** Route LLM calls to Groq `qwen/qwen3.8-27b` (`llm_service.py`) and voice STT to `STT_PROVIDER=groq` (`multimodal_service.py`).
- **Retraining & Scaling Loop (Deepening Model Behavior):**
  1. Collect real edge cases & weak responses into `ai_pipeline/datasets/`.
  2. Scale up base Qwen checkpoint or adjust LoRA rank/epochs in Colab, then re-export `.gguf`.
  3. Tune `SYSTEM` prompt + sampling (`temperature`/`repeat_penalty`) in `Modelfile`, and mirror prompt/model upgrades in `backend/app/core/config.py` (`GROQ_MODEL`) + `llm_service.py`.
- **Expanding Think it Bank & RAG (`backend/app/data/seed_bank.py`, `vector_service.py`):**
  1. Add curated multilingual sparks (`THINKIT_BANK_ITEMS` / `database/0N_*.sql`) organized by human domains.
  2. Regenerate `pgvector` embeddings (`EMBEDDING_PROVIDER=local`) so `ThoughtComposer` auto-cross matches deeper ideas via HNSW cosine similarity.

## 5. Production Keep-Alive & Demo Sunset Policy
- **UptimeRobot + Render:** Expose `@app.api_route("/api/health", methods=["GET", "HEAD"])` in `backend/app/main.py` (`HEAD` is required for UptimeRobot default pings to prevent Render cold sleeps).
- **Demo Users Sunset (Never rename/convert demo users to real humans):**
  1. *0–20 real users:* Keep visible with neutral `Demo` badge + server-enforced `401`/`403` blocks.
  2. *20–100 real users:* Hide `is_demo` from `RightSidebar` suggestions; sort real users first.
  3. *100+ real users:* Toggle `SHOW_DEMO_CONTENT=false` in prod or clean via `DELETE FROM profiles WHERE is_demo = TRUE;`.

## 6. Verification, Linters & Ops Gate
- **Backend Tests & Lint:**
      cd backend && uv run pytest -q
      cd backend && uv run ruff check .
- **Frontend Types, Lint & Build:**
      cd frontend && ./node_modules/.bin/tsc -p tsconfig.json --noEmit && npm run build
      cd frontend && npx eslint .
- **Safe Lint Adoption Rule:** Always run read-only `ruff check` / `eslint` first to catch real bugs (unused vars, bad hooks, unawaited calls) without diff noise; run `ruff format` / `prettier --write` only in dedicated cleanup commits outside launch day.
- **Prod DB Scripts:** Pass Render `DATABASE_URL` in memory via `read -rsp`, normalize `postgresql://` -> `postgresql+asyncpg://` using `if/fi`, then `unset DB_URL`.

## 7. Launch & Distribution Checklist
- **Demo Video:** Record 1080p/30fps via OBS PipeWire (Wayland, `x264`) as founder account; trim + append branded outro in Kdenlive.
- **Channels:** LinkedIn (native video + link ONLY in 1st comment), Peerlist/Uneed/Microlaunch, Reddit (4-day warmup), X (pinned video + replies).

## 8. Planning Questionnaire Gate (Before Coding)
For new features, configs, or changes not covered here, **pause coding and ask a brief numbered questionnaire**:
1. **Config:** New env vars, AI/storage/auth providers, or OAuth scopes?
2. **Data & Privacy:** DB changes (`database/0N_*.sql`), `is_demo`/`is_anonymous` rules, or rate limits?
3. **UX & Quality:** Desktop/Mobile/PWA behavior, ES/EN copy, and lint/test checks?
Wait for answers, confirm the plan, then code.
