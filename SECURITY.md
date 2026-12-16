# Security Policy

## Scope

This policy covers the Think it codebase and deployments:

- **Frontend** — React PWA served from Vercel (`frontend/`).
- **Backend** — FastAPI service on Render (`backend/`).
- **Database schema** — PostgreSQL + `pgvector` and Storage on Supabase (`database/`).

## Reporting a vulnerability

**Do not open a public issue containing an exploit, payload, or reproduction steps for an unfixed vulnerability.**

Report privately through **GitHub Security Advisories** on `abmserrut/thinkit-saas`:
<https://github.com/abmserrut/thinkit-saas/security/advisories/new>

Please include:

- A short description of the issue and its impact.
- Affected component (frontend, backend, database schema) and, if known, the file or endpoint.
- Reproduction steps or a proof of concept that avoids real user data.
- Any suggested mitigation.
- Whether you want to be credited, and under what name.

## Response expectations

These are best-effort targets for a small project, not a contractual SLA:

- Acknowledgement of the report: within ~5 business days.
- Initial assessment and severity triage: within ~10 business days.
- Fix timeline: depends on severity and on the maintainer's availability; we will keep you updated in the advisory thread.

No security certification (ISO 27001, SOC 2, PCI-DSS, or similar) is claimed for this project. Any statement about security posture should be verified against the repository before being repeated.

## Secrets and configuration

- Sensitive values live only in untracked `.env` files and in the hosting providers' environment variable stores (Render, Vercel, Supabase).
- `.env` files are never part of the repository. `backend/.env.example` contains variable names and placeholder values only.
- If you believe a credential was exposed, report it privately as described above; do not paste the value into a public issue.

## Supported versions

Only the current `main` branch and the live production deployment are supported. Older commits and forks are not maintained.
