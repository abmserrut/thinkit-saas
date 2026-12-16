# Contributing to Think it

Thanks for your interest. This document describes how the project is actually run and verified today.

## Requirements

- **Node 22 + `npm`** (frontend).
- **Python 3.12 + `uv`** (backend; `pyproject.toml` requires `>=3.12`).
- **PostgreSQL with the `pgvector` extension** — Supabase (hosted) or a local instance.
- `git`.

> **Known limitation:** `backend/app/core/database.py` currently hardcodes `ssl="require"` in the async engine. A local PostgreSQL without TLS will therefore fail to connect. Making this configurable is planned for Phase 2 (PR #7); until then, use a TLS-enabled database (Supabase) for local backend work.

## Backend setup

```bash
cd backend
cp .env.example .env        # then fill in real local values
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

API docs are served at `/docs` when `DISABLE_DOCS=false`.

## Frontend setup

```bash
cd frontend
npm ci
npm run dev
```

## Mandatory checks before opening a PR

```bash
cd backend && uv run pytest -q
cd frontend && npm run lint && npm run build
```

`npm run lint` currently runs `tsc --noEmit` only. `oxlint`, `ruff`, Playwright E2E, Vitest, and GitHub Actions CI are **not active yet**; they are scheduled for Phases 2–4. Do not claim they run on your PR.

## Workflow

- **GitHub Flow:** `main` stays stable; work on short-lived branches and open a PR.
- **Conventional Commits** for commit messages.
- **Small PRs** with a clear scope and the exact commands you ran.
- Read `AGENT.md` (local environment, least privilege, non-regression contract) and `.skills/thinkit-lifecycle/SKILL.md` (schema, security, and release rules) before changing code.
- Never commit `.env` files or real credentials. All code, comments, and commit messages are written in English.

## Reporting security issues

See `SECURITY.md`. Do not open a public issue with an exploit.
