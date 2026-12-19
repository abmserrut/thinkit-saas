# Master Guide — Think it

[English](MASTER_GUIDE.md) | [Español](GUIA_MAESTRA.md)

Official product documentation of the approved stabilization, hardening, and launch plan for Think it. Source of truth: [`docs/GUIA_MAESTRA.md`](GUIA_MAESTRA.md) (Spanish). All routes, identifiers, and variable names remain in English.

## 1. Purpose and Non-Regression Contract

Turn Think it into a SaaS ready for real testers without breaking what already works. Every phase is evaluated against this non-regression contract:

- Calm visual identity (indigo/slate/emerald) with light and dark modes.
- JWT with explicit algorithm and `exp`/`sub` claims; 72-byte check for bcrypt.
- EXIF-free WebP re-encoding and `MAX_IMAGE_PIXELS` limit.
- SSRF origin validation in OCR without following redirects.
- `run_in_threadpool` + `_read_limited` (413) in `multimodal.py`.
- `statement_cache_size=0` for PgBouncer on Supabase.
- Server-enforced `is_demo` isolation (`401` on login/JWT, `403` on DMs).
- `include_email=False` by default and `ON DELETE CASCADE` on owned rows.
- Backend security test suite passing.

## 2. Development Tooling and Workflow

- **Tooling:** Node 22 + `npm`, Python 3.12 + `uv`, and `git` (Docker and Bun are not required locally; the Docker image is verified in CI).
- **Workflow:** short-lived branch implementation → full `git diff` review → real checks (`pytest`, `tsc`, `build`, `git diff --check`) → Conventional Commits → reviewed and merged PR using GitHub Flow.
- **Least privilege:** never read or print `.env`; do not touch files outside the task allowlist; no `git add .`, `git commit`, or `git push` without explicit authorization.
- **Mandatory Read Log:** every PR reports files read, commands executed, and files modified; anything unchecked is labeled `Not verified` (`No verificado`).

## 3. Phased Plan and Approved PRs

### Phase 0 — Governance and Baseline

- **PR #1 `chore/phase-0-governance-baseline`:** `AGENT.md`, `backend/.env.example`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/GUIA_MAESTRA.md`, reference in `.github/copilot-instructions.md`, and measured baseline. No application code changes. (completed, merged in f185af4)

### Phase 1 — P0, Tester-Ready

- **PR #2:** fix de-anonymization via `q=` in `thoughts.py`; require auth and quota on `POST /api/thoughts/synthesize`; rate limits on write endpoints; `DISABLE_DOCS=true` on Render (verified: `/docs`, `/redoc`, and `/openapi.json` -> `404`). (completed, merged in 3980d34)
- **PR #3:** `database/07_rls_and_indexes.sql` (RLS + indexes) and idempotent `03_upgrades.sql`. (completed, merged in e8ced93; executed on Supabase: 0 errors, 10/10 tables with RLS in Security Advisor)
- **PR #4:** client resilience — `getMe()` degrades only on `401`, `422` parsing, `AbortController` timeout, skeleton, and `ErrorBoundary`. (completed, merged in 1c88ed2)
- **PR #5a:** safety and feedback backend + SQL (`database/08_safety_and_feedback.sql` with RLS, `block`/`mute`, `reports`, `feedback`). (completed, merged in 85df712; SQL 08 executed on Supabase and endpoints verified on Render)
- **PR #5b:** report/block/mute UI, "not therapy" notice, Terms and Privacy (Panama Law 81 and GDPR), and Feedback & Contact module. (completed, merged in 114370d)
- **PR #6a:** `passlib` → `pwdlib[argon2,bcrypt]` migration (Argon2id + transparent re-hash), HTTPS `email_service` adapter (`console`/`resend`/`brevo`), `database/09_auth_tokens_and_verification.sql` with RLS, and recovery/verification endpoints without leaking `409`. (completed, merged in b86f009; SQL 09 executed on Supabase and `/api/auth/capabilities` verified on Render)
- **PR #6b:** `AuthModal` UI (recovery, honest notice when `email_enabled=false`, verification), `?reset_token=`/`?verify_token=` parsing, and verification banner. (completed, merged in 1a679c0)

### Phase 2 — P1A, Performance and CI/CD

- **PR #7a:** eliminate N+1 queries in `_serialize_thoughts_batch` and `build_profiles_with_stats_batch`; fix DMs (`/threads` by active conversations + blocking, `/{other_id}` latest with `before` and batch); `calcular_embedding_async` and `EMBEDDING_MODEL`; conditional `reasoning_format` + Ollama `try/except` in `llm_service`; configurable `DATABASE_SSL`. (completed, merged in 5ab2cef; `GET /api/thoughts?limit=60` on Render: 1.55 s → 0.51–0.71 s with identical 71,773 B payload; note: `thoughts.embedding` is stored when `hf`/`local` is set, not yet queried)
- **PR #7b:** "load more" feed pagination (`limit`/`offset`) and "load older messages" in `InboxSection` (`before`). (completed, merged in 109b40c; verified live on Vercel)
- **PR #8a:** non-root `Dockerfile` with `uv.lock` (local ML dependencies in `local-ai` extra), security/CSP headers in `vercel.json` (with `microphone=(self)`), strict URL/avatar allowlist in `schemas.py` + 6 static SVGs in `frontend/public/avatars/`, `DISABLE_DOCS` in `Settings`, and `README.md`/`README.es.md` alignment. (completed, merged in ec247cc; CSP headers and static avatar verified on Vercel, `/docs` → `404` on Render)
- **PR #8b:** `.github/workflows/ci.yml` with `dist < 5 MB` budget, PostgreSQL (`pgvector`), and non-root Docker verification in CI; `oxlint` + `ruff` + `vitest` (10 `thinkItService` tests); explicit `"strict": true` in `frontend/tsconfig.json`. (completed, merged in 950c21d; 3/3 GitHub Actions jobs green on PR #12 and `push` to `main`, including non-root `backend/Dockerfile`)

### Phase 3 — P1B, Mobile-First UX, Demo, i18n, Routing, and a11y

- **PR #9:** demo users isolated in their own menu section, excluded from suggestions and the real feed. (completed, merged in a0effba; CI green; verified live on Render: `/api/thinkers` 8/0, `?demo_only=true` 0/5, `/api/thoughts` 24/0, `?demo_only=true` 0/10, `zero_rollo` 1/0 and 0/2; Vercel bundle includes `Espacio de ejemplos` and `Demo showcase`)
- **PR #10:** i18n — pluralization, ISO dates in local time, `trends`/anonymous/`Light-Dark`, stopwords, explicit AI output language, and duplicate AI title removal. (completed, merged in b94e36e; CI green; verified live on Render `/api/trends` and `/api/thinkers` ISO, and Vercel bundle with `Anonymous Thinker`, `#FirstSparks`, `es-PA`, and `Panamá — INSAM:`)
- **PR #11a:** `React.lazy` + `LazyBoundary` + dynamic `canvas-confetti` (resolving the `>500 kB` chunk warning), History API routing (`/app`, `/t/:id`, `/u/:handle`, `/demos`, `/feedback`, `/privacy`, `/terms`), `GET /api/users/by-handle/{handle}` and `GET /api/thoughts/{thought_id}` with strict visibility, and `ShareModal` with `/t/:id` link. (completed, merged in 7a5e725; CI green; main chunk 538.62 kB -> 369.90 kB with no `>500 kB` warning; verified live on Render `/api/users/by-handle` and `/api/thoughts/{id}`, and Vercel 8 routes returning 200 across 16 chunks)
- **PR #11b:** incremental decomposition of `App.tsx` and `ThoughtComposer.tsx` into `src/hooks/*`. (completed, merged in 305b3d8; CI green; 5 hooks in `src/hooks/*` + 7 tests, 38 passed; Vercel bundle 372,914 B across 16 chunks)
- **PR #12:** a11y — `useDialog`, `minLength={8}`, contrast, `>= 44px` touch targets, removal of continuous `animate-pulse` in `ThoughtCard.tsx`/`Logo.tsx`, `MotionConfig reducedMotion`; PWA with `viewport-fit=cover`, `maskable` icons, `sw.js`, `html.dark`, and dark scrollbar; manifest `screenshots` deferred to PR #14 and `minLength={8}` already present in `AuthModal.tsx`. (completed, merged in ee7bfcd; CI green; verified live on Vercel: `index-B23dOBZx.js` 378 kB, 16 chunks, lazy `SupportNotice`, `manifest.webmanifest` `id=/` with 4 split `any`/`maskable` icons, `sw.js` `thinkit-pwa-v3`)

### Phase 4 — P1C, Videos, Landing, and E2E

- **PR #13a:** backend + SQL (`database/10_video_media_assets.sql`) and `storage_service` adapter on Supabase Storage: direct signed uploads, 15 MB / 60 s cap, `video/mp4` + `video/webm`, public thoughts only (no video on private thoughts). (completed, merged in 7a8d81a; CI green; live Render: `/api/media/capabilities` with `video_enabled: true`, `15 MB` / `60 s`, and `public_only: true`; `/api/thoughts` returns 200 with video keys)
- **PR #13b:** frontend — direct XHR upload with progress, cover frame, `preload="none"` player, privacy guard, CSP `connect-src`, and 2 minor follow-up fixes from PR #12. (completed, merged in 7f2d6bb; CI green; verified live on Vercel: direct upload, Public lock, playback, deletion, and `thinkit-videos` bucket cleanup)
- **PR #14:** dedicated landing page at `/` inside `frontend/` with `React.lazy` (optional click-to-play demo via `VITE_LANDING_DEMO_VIDEO_URL` and redirect for authenticated users to `/app`), `robots.txt`, `sitemap.xml`, `1200x630` `og-image.png`, `screenshots` in `manifest.webmanifest`, `@fontsource-variable` (with updated CSP), `sw.js` `v4`, and video box polish. (completed, merged in 95409a9; CI green; verified live on Vercel: landing at `/`, `/app`, `robots.txt`, `sitemap.xml`, `og-image.png` 1200x630, manifest screenshots, `sw.js` v4, `@fontsource-variable`, CSP without Google Fonts, and click-to-play demo returning 200)
- **PR #14b:** unified visual polish — Supabase-style mobile header (independent circular avatar + square menu button), reusable 1 px gradient border system (indigo/emerald and contrast variant) on key app/landing cards and buttons, soft ambient corner glows, generous spacing, and subtle `motion/react` micro-animations (respecting `reducedMotion`). (completed, merged in dc776f3, GH #21)
- **PR #14c:** mobile/tablet compositing fix (`backdrop-blur` on gradient-border cards), light-mode balance, and `CRITICAL CONTRAST` legibility. (completed, merged in c69e74e, GH #22)
- **PR #14d:** light-mode depth (`slate-100`, shadows, and borders), AA contrast (`emerald-700`/`rose-700`/`indigo-600`, `to-emerald-700` CTAs, `text-slate-600`), `.dark .thinkit-gradient-border-contrast::before` safeguard, `Trending Sparks` empty state, EN placeholder, and tighter vertical landing spacing. (completed, merged in d45d717, GH #23)
- **PR #15:** Playwright E2E + `axe-core` at `1280x800` and `360x800` (`locale: 'es-PA'`), `LazyMotion` + `domAnimation` + `m.div` in `LandingPage.tsx`, `useDialog` on the mobile drawer, and `sw.js` `v5`. (completed, merged in 364b369, GH #24; CI green with Chromium E2E + `axe-core`; verified live on Vercel: `LandingPage` 107.3 kB, `sw.js` v5 with `cacheHtmlAssets`; 13 passed, 1 skipped on desktop-1280, plus 2 AA fixes in Sidebar/RightSidebar)

### Phase 5 — Launch

- **PR #16:** dark-mode parity on `/app` (`dark:bg-slate-950` + ambient corner glows matching the landing), typographic hierarchy in `ThoughtCard.tsx`, `resolved.pathname.startsWith('/assets/')` hardening in `sw.js`, and `axe-core` E2E coverage on rendered `ThoughtCard` cards (`insight` + `contrast`). (completed, merged in 469d2fb, GH #25; CI green with E2E + `axe-core`; verified live on Vercel)
- **PR #16b:** 3-tier dark surface depth for core `/app` surfaces (Option A in `RightSidebar`: translucent `slate-950/75` rail + `slate-950/85` cards with gradient borders and `shadow-xl`; `ThoughtCard`, `ThoughtComposer`, `MobileNav`, and mobile drawer/search controls in `App.tsx`), compact single-row mobile action bar in `ThoughtCard.tsx` (full accessible labels + compact counts under `sm:`), and added E2E/`axe-core` assertions (`mobile-360` action row, dark mobile drawer, and `sparkers` in the test feed). (completed, merged in 70b96d7, GH #26; CI green with E2E + `axe-core`; verified live on Vercel)
- **PR #16c:** dark balance: shared balanced dark surface (`thinkit-card-surface`), crisper gradient stops on dark borders (`thinkit-gradient-border`), auto-hiding internal scrollbar (`thinkit-scrollbar-auto`) on sidebars and mobile drawer, slightly more translucent `<main>` and `RightSidebar`, card parity in `My Thinkers`, and E2E test for `RightSidebar` scrollbar hover. (completed, merged in 9d5a69c, GH #27; CI green with E2E + `axe-core`; verified live on Vercel)
- **PR #16d:** visual parity across the remaining 7 menu sections (`ZeroRollo`, `Demos`, `DailyThink`, `Feedback`, `Inbox`, `Profile`, `ThoughtDetail`) + `axe-core` on `/demos` and `/feedback`. (completed, merged in 17efdd1, GH #28; plus 2 pre-existing light-mode AA contrast fixes in `DemoBadge.tsx` and `DemoSection.tsx`; CI `pull_request` 50362635930 and `push` 50362532262 green; verified live on Vercel)
- **PR #16e:** visual parity across all 6 modals (`Auth`, `Invite`, `Legal`, `OnboardingTour`, `SafetyReport`, `Share`) + `axe-core` on `/privacy`, `/terms`, and dark `AuthModal` (keeping the 3 viewport-exclusive skips visible in the report). (completed, merged in 40900a8, GH #29; CI `pull_request` 50370725921 and `push` 50371944338 green; verified live on Vercel; includes `tabIndex={0}` in `LegalModal.tsx` and `waitForFiniteAnimations` in `smoke.spec.ts`)
- **PR #17:** v2.0.0 release prep (`CHANGELOG.md`, version alignment to `2.0.0`, and dynamic limits in video messages inside `multimodal.py`; HTTP 416 handling in `storage_service.py` and `focus-visible` ring in `LegalModal.tsx` deferred to follow-up PRs). (completed, merged in 761ccbb, GH #30, tag `v2.0.0`; CI `pull_request` 50380272209 and `push` 50380895002 green; verified live on Vercel and Render)
- **PR #18 (post-v2.0.0):** HTTP 416 handling in `inspect_object` (`storage_service.py`) for 0-byte objects and inner `focus-visible` ring on `LegalModal.tsx` scroll container. (completed, merged in 08fcff6, GH #31; CI `pull_request` 50403002755 and `push` 50403386153 green; verified live on Vercel and Render)
- **PR #19 (post-v2.0.0):** clean chevron spacing (`ChevronDown` + `appearance-none pr-9`) across the 5 native `<select>` elements (`ThoughtComposer.tsx` and `ProfileView.tsx`) and subtle dark gradient glow (`thinkit-drawer-surface`) on the mobile drawer (`App.tsx`, `index.css`). (completed, merged in ca5c830, GH #32; CI `pull_request` 50414883002 and `push` 50415081322 green; verified live on Vercel)
- **PR #20 (post-v2.0.0):** `mobile-web-app-capable` meta tag in `frontend/index.html` (retaining `apple-mobile-web-app-capable` for older iOS Safari), prompt hardening in `llm_service.py` (untrusted input sanitization, `<user_thought>`/`<cross_reference>` delimiters, ES/EN anti-injection rules, and Ollama `num_predict: 600`), and unit tests in `backend/tests/test_llm_prompt_hardening.py`; restricting `SynthesizeRequest.format` to `Literal` remains deferred because `test_synthesize_user_rate_limits` sends `format: "poem"`. (completed, merged in fd6c639, GH #33; CI `pull_request` 50419765399 and `push` 50420614256 green; verified live on Vercel and Render, clean Incognito console)
- **PR #21 (post-v2.0.0, Front 3A):** refreshed `landing-hero.webp` (73 KB), `landing-video-poster.webp` (26 KB), and `og-image.png` (1200x630 with `favicon.svg` + `Plus Jakarta Sans` + human photo), plus `og:image:type`, retaining `landing-preview.png` with the real UI view and all brand frames/gradients. (completed, merged in 8dc4ffc, GH #34; CI `pull_request` 50429489079 and `push` 50429750000 green)
- **PR #22 (post-v2.0.0, Front 3B):** ~44 s 1080p30 EN demo (warm intro/outro, EN narration with `edge-tts`, ducked ambient bed, and bottom-pill `libass` subtitles), new 1920x1080 `landing-video-poster.webp` (~48 KB) and 1280x720 `landing-preview.webp` (~55 KB) with the real UI view, ES/EN `0:44` duration badge, `.webp` manifest and references, and removal of `landing-preview.png`. (completed, merged in a006497, GH #35; CI `pull_request` 50444526799 and `push` 50444795657 green; verified live on Vercel and Render, with `thinkit-demo-en.mp4` returning `200 video/mp4` and `11,512,274 B`; `README.md` and `README.es.md` updated)
- **PR #23 (post-v2.0.0, Front 4):** realistic Privacy-First strip and accessible minimalist FAQ on the landing page (ES/EN): 4 honest privacy and control cards linking to the privacy policy, and a native `<details>`/`<summary>` accordion with `thinkit-gradient-border`, rotating `ChevronDown`, touch targets, and `focusRing`, with no invented certifications or visual regressions. (completed, merged in 54fb84d, GH #36; CI `pull_request` 50450384038 and `push` 50450627200 green; verified live on Vercel (`LandingPage-lGox82MQ.js`) and Render (`/api/health` 200), with `og-image.png` v3 refreshed in LinkedIn Post Inspector)
- **Operational closeout (post-PR #23, Front 4):** 2FA/MFA enabled on Vercel, GitHub, and personal Supabase account; custom domain and transactional email on Render deferred until budget; pending items are legal review of `/privacy` and `/terms` (Panama Law 81 of 2019 / GDPR) and physical mobile testing (`0:44` video on Safari iOS/Android + PWA install + offline mode).

## 4. Real Baseline (`6c4b9d5`)

Measured on the `chore/phase-0-governance-baseline` branch on 2026-12-16, prior to any Phase 1 changes:

| Check | Command | Result |
| --- | --- | --- |
| Backend tests | `cd backend && uv run pytest -q` | `8 passed, 1 warning in 3.44s` |
| Frontend lint | `cd frontend && npm run lint` (`tsc --noEmit`) | No errors or output |
| Frontend build | `cd frontend && npm run build` | 2109 modules; `index.html` 1.97 kB (gzip 0.76 kB), CSS 89.99 kB (gzip 13.10 kB), JS 457.43 kB (gzip 125.70 kB); 565 ms |
| Build size | `du -sk dist` | `840 KB` |
| Dependencies | `npm audit --omit=dev` | `found 0 vulnerabilities`, exit code 0 |
| RLS in SQL | `grep -inE "row level security|create policy" database/*.sql` | `NO_RLS_FOUND` (no RLS yet; addressed in PR #3) |

**Not verified** in this baseline: actual execution of `oxlint`, `ruff`, Vitest, Playwright, or CI (did not exist yet); `backend/Dockerfile` image build; live status of Supabase, Render, Vercel, and UptimeRobot; test coverage (not measured).
