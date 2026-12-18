# Changelog

All notable changes to Think it are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-12-18

### Added

- Safety and feedback features: content reports, block/mute, legal modals with the "not therapy" notice, Terms and Privacy pages, and a feedback/contact flow (PRs #5, #6).
- Authentication recovery and email verification: backend endpoints, Argon2id password hashing with transparent re-hash, and capability-aware recovery/verification UI (PRs #7, #8).
- Demo isolation: demo profiles and posts moved to a dedicated showcase section, excluded from suggestions and the real feed (PR #13).
- Direct short-video upload: signed uploads to the `thinkit-videos` bucket, `video/mp4` and `video/webm`, 15 MB / 60 s limits, public thoughts only, poster support, and playback UI (PRs #18, #19).
- Dedicated lazy-loaded landing page with SEO metadata (`robots.txt`, `sitemap.xml`, `og-image.png`), manifest screenshots, and self-hosted `@fontsource-variable` fonts (PR #20).
- Playwright + axe-core end-to-end coverage on desktop and mobile viewports (PR #24; expanded to `37 passed, 3 skipped` through PR #29).

### Changed

- Aligned the release version to `2.0.0` across the backend API metadata, Python package, and frontend package manifests (guide PR #17).
- Database hardening: RLS enabled with deny-by-default policies, query indexes, and an idempotent seed migration (PR #3).
- Performance: removed feed/profile N+1 queries, fixed DM pagination, and made embeddings asynchronous (PR #9); added load-more pagination for feeds and older DM history (PR #10).
- Frontend resilience and delivery: ErrorBoundary, fetch timeouts, 422 parsing, and feed fallbacks (PR #4); lazy-loaded chunks and History API routing for `/app`, `/t/:id`, `/u/:handle`, `/demos`, `/feedback`, `/privacy`, and `/terms` (PR #15).
- Design system: Supabase-style mobile header, reusable 1 px gradient borders, mobile compositing fix, light-mode depth and AA contrast, and dark-mode parity across `/app`, 7 menu sections, and 6 modals using `thinkit-card-surface` and `thinkit-scrollbar-auto` (PRs #21–#29).
- Motion and PWA: `LazyMotion` with `domAnimation`, reduced-motion support, and `sw.js` v5 (PR #24).

### Fixed

- Auth and rate limiting: guarded anonymous search and required authentication plus rate limits on write endpoints (PR #2).
- Internationalization: pluralization, local ISO dates, localized trends, explicit AI language selection, and removal of duplicate AI-generated titles (PR #14).
- Accessibility: keyboard-focusable scroll container in `LegalModal`, and light-mode AA contrast fixes in `DemoBadge` and `DemoSection` (PRs #28, #29).
- Video upload validation now reports the configured size and duration limits dynamically instead of hardcoded 15 MB / 60 s messages (guide PR #17).

### Security

- Media URL allowlist, Vercel security headers, and a non-root backend Dockerfile (PR #11).
- Argon2id password hashing with transparent re-hash on login (PR #7).
- RLS on safety and feedback tables (PR #5) and deny-by-default RLS with query indexes across the schema (PR #3).

### Known Follow-ups

- External legal review pending for Panama Law 81 of 2019 and GDPR compliance.
- Optional transactional email domain setup pending.
- Deferred polish: `storage_service.py` 416 handling, `LegalModal.tsx` focus-visible ring, and an `ImageCropModal` fill review.
- Planned: a code-built ~45 s demo video and curated landing imagery.

## [1.0.0] - 2026-12-06

- Baseline release at commit `6c4b9d5`, which added the Ko-fi sponsorship link in `FUNDING.yml`.
