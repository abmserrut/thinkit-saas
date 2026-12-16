# AGENT.md — Operating Rules for AI Agents

Rules for any AI agent (OpenCode, Copilot, Cursor, etc.) working on this repository.

## Local environment (Pop!_OS 24.04 LTS)

- Intel i7-9750H (6c/12t), 23.11 GiB RAM (~4.9 GiB free with a browser open), Intel UHD 630.
- **The NVIDIA GTX 1650 is defective: NEVER use CUDA or NVIDIA drivers.**
- **No local Docker and no Bun:** use Node 22 + `npm`, Python 3.12 + `uv`, and `git`.
- Do not touch audio, PipeWire, Wayland, or Handy (`F9`).

## Stack & topology

- `frontend/` — React 19 + TypeScript + Vite 8 + Tailwind CSS v4 PWA → **Vercel**.
- `backend/` — FastAPI + `uv` + SQLAlchemy async → **Render**.
- `database/` — PostgreSQL 16 + `pgvector` + Storage → **Supabase**.
- `ai_pipeline/` — Ollama `thinkit-ai` (fine-tuned Qwen) + Groq cloud parity.
- Keep-alive: UptimeRobot pings `HEAD /api/health`.

## Git workflow & least privilege

- GitHub Flow: `main` is always stable, work happens on short-lived branches, PRs must pass checks.
- Conventional Commits for every commit message.
- Never run `git add .`, `git commit`, or `git push` as an execution sub-agent unless explicitly authorized.
- Never read or print `.env` files.
- Never touch files outside the task allowlist.

## Non-regression contract (do not break)

- Visual identity: indigo/slate/emerald calm theme with dark/light mode.
- JWT with explicit algorithm plus `exp`/`sub` claims.
- bcrypt 72-byte password length check before hashing.
- WebP re-encoding without EXIF + `MAX_IMAGE_PIXELS` guard.
- OCR SSRF origin check without following redirects.
- `run_in_threadpool` + `_read_limited` (413) in `multimodal.py`.
- `statement_cache_size=0` for PgBouncer compatibility.
- Server-enforced `is_demo` isolation (`401` on login/JWT, `403` on DMs).
- `include_email=False` by default in serializers.
- `ON DELETE CASCADE` on owned rows.
- Existing backend security tests must keep passing.

## Mandatory agent protocol

1. **Read Log** — list the exact files/commands read and the files modified.
2. **Small step** — define acceptance criteria before editing anything.
3. **Real verification** — `pytest`, `tsc`, `build`, `git diff --check`. Never claim a check passed without running it.
4. **Label unverified items explicitly** as `No verificado`.

## References

- `.skills/thinkit-lifecycle/SKILL.md` — read before iterations, schema changes, or security work.
- `/usr/local/bin/webcmd` (`.skills/webcmd/SKILL.md`) — inspect live/local endpoints and Ollama without wasting tokens.
