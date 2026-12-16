# Copilot Project Instructions — Think it

- **Stack:** `frontend/` (React 19 + TypeScript + Vite + Tailwind v4), `backend/` (FastAPI + `uv` + SQLAlchemy async + PostgreSQL/pgvector), `ai_pipeline/` (Ollama `thinkit-ai`).
- **Checks:** Run backend tests with `cd backend && uv run pytest -q` (never bare `python3 -m pytest`). Build frontend with `cd frontend && npm run build`.
- **Code Standard:** Explain to the user in their language (Spanish/English), but keep all code, identifiers, comments, and commit messages in clean English.
- **WebCMD Tooling:** To inspect live/local endpoints, ports, Ollama, or direct URLs, invoke `/usr/local/bin/webcmd` (`check-ports`, `test-endpoint`, `ollama-health`, `fetch-text <DIRECT_URL>`). Read `.skills/webcmd/SKILL.md` for details. Do not use `fetch-text` as a search engine.
- **Lifecycle Skill:** Read `.skills/thinkit-lifecycle/SKILL.md` before planning iterations, schema changes, security updates, or releases.
- **Agent Rules:** Read `AGENT.md` for the Pop!_OS environment limits, the non-regression contract, least-privilege permissions, and the mandatory Read Log protocol.
- **Master Plan:** Read `docs/GUIA_MAESTRA.md` for the approved phase/PR roadmap and the current baseline.
