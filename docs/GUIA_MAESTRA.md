# Guía Maestra — Think it

Documento operativo del plan aprobado de estabilización, endurecimiento y lanzamiento de Think it. Las rutas, identificadores y nombres de variables se mantienen en inglés.

## 1. Propósito y principio de No Regresión

Convertir Think it en un SaaS listo para testers reales sin perder lo que ya funciona. Toda fase se evalúa contra este contrato de no regresión:

- Identidad visual calmada (indigo/slate/emerald) con modo claro y oscuro.
- JWT con algoritmo explícito y claims `exp`/`sub`; verificación de 72 bytes en bcrypt.
- Re-codificación WebP sin EXIF y límite `MAX_IMAGE_PIXELS`.
- Comprobación de origen SSRF en OCR sin seguir redirecciones.
- `run_in_threadpool` + `_read_limited` (413) en `multimodal.py`.
- `statement_cache_size=0` para PgBouncer en Supabase.
- Aislamiento `is_demo` aplicado en servidor (`401` en login/JWT, `403` en DMs).
- `include_email=False` por defecto y `ON DELETE CASCADE` en filas propias.
- Suite de tests de seguridad del backend en verde.

## 2. Entorno real y flujo de trabajo

- **Hardware/SO:** Pop!_OS 24.04 LTS, Intel i7-9750H (6c/12t), 23.11 GiB RAM, Intel UHD 630. La GTX 1650 está defectuosa: no se usa CUDA ni drivers NVIDIA. Sin Docker ni Bun locales: Node 22 + `npm`, Python 3.12 + `uv`, `git`.
- **Flujo:** OpenCode ejecuta cada PR → revisión del `git diff` completo → validaciones reales (`pytest`, `tsc`, `build`, `git diff --check`) → GitHub Flow con ramas cortas y Conventional Commits → PR revisado y mergeado.
- **Permisos mínimos:** nunca leer ni imprimir `.env`; no tocar archivos fuera del allowlist de la tarea; sin `git add .`, `git commit` ni `git push` sin autorización explícita.
- **Read Log obligatorio:** cada PR reporta archivos leídos, comandos ejecutados y archivos modificados; lo no verificado se marca como `No verificado`.

## 3. Plan por fases y PRs aprobados

### Fase 0 — Gobernanza y baseline

- **PR #1 `chore/phase-0-governance-baseline`:** `AGENT.md`, `backend/.env.example`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/GUIA_MAESTRA.md`, referencia en `.github/copilot-instructions.md` y baseline medido. Sin cambios en código de aplicación. (completado, mergeado en f185af4)

### Fase 1 — P0, listo para testers

- **PR #2:** corregir de-anonimización vía `q=` en `thoughts.py`; exigir auth y cuota en `POST /api/thoughts/synthesize`; rate limits en escrituras; `DISABLE_DOCS=true` en Render (verificado: /docs, /redoc y /openapi.json -> 404). (completado, mergeado en 3980d34)
- **PR #3:** `database/07_rls_and_indexes.sql` (RLS + índices) y `03_upgrades.sql` idempotente. (completado, mergeado en e8ced93; ejecutado en Supabase: 0 errors, 10/10 tablas con RLS en Security Advisor)
- **PR #4:** resiliencia de cliente — `getMe()` solo degrada ante `401`, parseo de `422`, timeout con `AbortController`, skeleton y `ErrorBoundary`. (completado, mergeado en 1c88ed2)
- **PR #5a:** backend + SQL de seguridad y feedback (`database/08_safety_and_feedback.sql` con RLS, `block`/`mute`, `reports`, `feedback`). (completado, mergeado en 85df712; SQL 08 ejecutado en Supabase y endpoints verificados en Render)
- **PR #5b:** UI de reportar/bloquear/silenciar, aviso "no es terapia", Términos y Privacidad (Ley 81 de Panamá y RGPD) y módulo de Feedback y Contacto. (completado, mergeado en 114370d)
- **PR #6a:** migración `passlib` → `pwdlib[argon2,bcrypt]` (Argon2id + re-hash transparente), adaptador `email_service` HTTPS (`console`/`resend`/`brevo`), `database/09_auth_tokens_and_verification.sql` con RLS y endpoints de recuperación/verificación sin filtrar `409`. (completado, mergeado en b86f009; SQL 09 ejecutado en Supabase y `/api/auth/capabilities` verificado en Render)
- **PR #6b:** UI en `AuthModal` (recuperación, aviso honesto si `email_enabled=false`, verificación), lectura de `?reset_token=`/`?verify_token=` y banner de verificación. (completado, mergeado en 1a679c0)

### Fase 2 — P1A, rendimiento y CI/CD

- **PR #7a:** eliminar N+1 en `_serialize_thoughts_batch` y `build_profiles_with_stats_batch`; arreglar DMs (`/threads` por conversaciones activas + bloqueo, `/{other_id}` más recientes con `before` y batch); `calcular_embedding_async` y `EMBEDDING_MODEL`; `reasoning_format` condicional + `try/except` de Ollama en `llm_service`; `DATABASE_SSL` configurable. (completado, mergeado en 5ab2cef; `GET /api/thoughts?limit=60` en Render: 1.55 s → 0.51–0.71 s con mismo payload 71,773 B; nota: `thoughts.embedding` se almacena si `hf`/`local`, pero aún no se consulta)
- **PR #7b:** paginación "cargar más" en el feed (`limit`/`offset`) y "cargar mensajes anteriores" en `InboxSection` (`before`). (completado, mergeado en 109b40c; verificado en vivo en Vercel)
- **PR #8a:** `Dockerfile` non-root con `uv.lock` (dependencias ML locales en extra `local-ai`), cabeceras de seguridad/CSP en `vercel.json` (con `microphone=(self)`), allowlist estricta de URLs/avatares en `schemas.py` + 6 SVGs estáticos en `frontend/public/avatars/`, `DISABLE_DOCS` en `Settings` y alineación de `README.md`/`README.es.md`. (completado, mergeado en ec247cc; cabeceras CSP y avatar estático verificados en Vercel, `/docs` → `404` en Render)
- **PR #8b:** `.github/workflows/ci.yml` con presupuesto `dist < 5 MB`, PostgreSQL (`pgvector`) y verificación Docker non-root en CI; `oxlint` + `ruff` + `vitest` (10 tests de `thinkItService`); `"strict": true` explícito en `frontend/tsconfig.json`. (completado, mergeado en 950c21d; 3/3 jobs de GitHub Actions en verde en PR #12 y `push` a `main`, incluyendo `backend/Dockerfile` non-root)

### Fase 3 — P1B, UX mobile-first, demo, i18n, routing y a11y

- **PR #9:** usuarios demo en su propia sección del menú, fuera de sugeridos y del feed real. (completado, mergeado en a0effba; CI en verde; verificado en vivo en Render: `/api/thinkers` 8/0, `?demo_only=true` 0/5, `/api/thoughts` 24/0, `?demo_only=true` 0/10, `zero_rollo` 1/0 y 0/2; bundle Vercel con `Espacio de ejemplos` y `Demo showcase`)
- **PR #10:** i18n — pluralización, fechas ISO a hora local, `trends`/anónimo/`Light-Dark`, stopwords, idioma explícito a la IA, quitar título duplicado de IA. (completado, mergeado en b94e36e; CI en verde; verificado en vivo en Render `/api/trends` y `/api/thinkers` ISO, y bundle Vercel con `Anonymous Thinker`, `#FirstSparks`, `es-PA` y `Panamá — INSAM:`)
- **PR #11a:** `React.lazy` + `LazyBoundary` + `canvas-confetti` dinámico (resolver aviso de chunk `>500 kB`), routing History API (`/app`, `/t/:id`, `/u/:handle`, `/demos`, `/feedback`, `/privacy`, `/terms`), `GET /api/users/by-handle/{handle}` y `GET /api/thoughts/{thought_id}` con visibilidad estricta y `ShareModal` con enlace `/t/:id`. (completado, mergeado en 7a5e725; CI en verde; chunk principal 538.62 kB -> 369.90 kB sin aviso >500 kB; verificado en vivo en Render /api/users/by-handle y /api/thoughts/{id}, y Vercel 8 rutas 200 con 16 chunks)
- **PR #11b:** descomposición incremental de `App.tsx` y `ThoughtComposer.tsx` hacia `src/hooks/*`. (completado, mergeado en 305b3d8; CI en verde; 5 hooks en src/hooks/* + 7 tests, 38 passed; bundle Vercel 372,914 B con 16 chunks)
- **PR #12:** a11y — `useDialog`, `minLength={8}`, contraste, targets táctiles `>= 44px`, quitar `animate-pulse` continuos en `ThoughtCard.tsx`/`Logo.tsx`, `MotionConfig reducedMotion`; PWA con `viewport-fit=cover`, iconos `maskable`, `sw.js`, `html.dark` y scrollbar oscuro; `screenshots` del manifest diferidos a PR #14 y `minLength={8}` ya presente en `AuthModal.tsx`. (completado, mergeado en ee7bfcd; CI en verde; verificado en vivo en Vercel: `index-B23dOBZx.js` 378 kB, 16 chunks, `SupportNotice` lazy, `manifest.webmanifest` `id=/` con 4 iconos `any`/`maskable` divididos, `sw.js` `thinkit-pwa-v3`)

### Fase 4 — P1C, videos, landing y E2E

- **PR #13a:** backend + SQL (`database/10_video_media_assets.sql`) y adaptador `storage_service` sobre Supabase Storage: subidas firmadas directas, tope 15 MB / 60 s, `video/mp4` + `video/webm`, pensamientos públicos únicamente (sin video en pensamientos privados). (completado, mergeado en 7a8d81a; CI en verde; Render en vivo: `/api/media/capabilities` con `video_enabled: true`, `15 MB` / `60 s` y `public_only: true`; `/api/thoughts` responde 200 con claves de video)
- **PR #13b:** frontend — subida directa con XHR + progreso, portada, reproductor `preload="none"`, guard de privacidad, `connect-src` en CSP y 2 correcciones pequeñas de seguimiento de PR #12. (completado, mergeado en 7f2d6bb; CI en verde; verificado en vivo en Vercel: subida directa, bloqueo Public, reproducción, borrado y limpieza del bucket thinkit-videos)
- **PR #14:** landing dedicada en `/` dentro de `frontend/` con `React.lazy` (demo click-to-play opcional vía `VITE_LANDING_DEMO_VIDEO_URL` y redirección de usuarios autenticados a `/app`), `robots.txt`, `sitemap.xml`, `og-image.png` de `1200x630`, `screenshots` en `manifest.webmanifest`, `@fontsource-variable` (con CSP ajustado), `sw.js` `v4` y pulido visual de la caja de video. (completado, mergeado en 95409a9; CI en verde; verificado en vivo en Vercel: landing en /, /app, robots.txt, sitemap.xml, og-image.png 1200x630, screenshots en manifest, sw.js v4, @fontsource-variable, CSP sin Google Fonts y demo click-to-play 200)
- **PR #14b:** pulido visual unificado — header móvil estilo Supabase (avatar circular independiente + botón de menú cuadrado), sistema reutilizable de bordes degradados de 1 px (indigo/emerald y variante contraste) en bloques/botones estratégicos de la app y la landing, iluminación ambiental suave en esquinas, mayor respiro y micro-animaciones sutiles con motion/react (respetando reducedMotion). (completado, mergeado en dc776f3, GH #21)
- **PR #14c:** fix de compositing móvil/tablet (`backdrop-blur` en tarjetas con borde degradado), equilibrio de modo claro y legibilidad `CRITICAL CONTRAST`. (completado, mergeado en c69e74e, GH #22)
- **PR #14d:** profundidad de modo claro (`slate-100`, sombras y bordes), contraste AA (`emerald-700`/`rose-700`/`indigo-600`, CTAs `to-emerald-700`, `text-slate-600`), blindaje `.dark .thinkit-gradient-border-contrast::before`, estado vacío `Trending Sparks`, placeholder EN y espaciado vertical más compacto en la landing. (completado, mergeado en d45d717, GH #23)
- **PR #15:** Playwright E2E + `axe-core` en `1280x800` y `360x800` (`locale: 'es-PA'`), `LazyMotion` + `domAnimation` + `m.div` en `LandingPage.tsx`, `useDialog` en el drawer móvil y `sw.js` `v5`. (completado, mergeado en 364b369, GH #24; CI en verde con Chromium E2E + axe-core; verificado en vivo en Vercel: LandingPage 107.3 kB, sw.js v5 con cacheHtmlAssets; 13 passed, 1 skipped en desktop-1280, más 2 fixes AA en Sidebar/RightSidebar)

### Fase 5 — Lanzamiento

- **PR #16:** paridad oscura en `/app` (`dark:bg-slate-950` + glows ambientales en esquinas como la landing), jerarquía tipográfica en `ThoughtCard.tsx`, endurecimiento `resolved.pathname.startsWith('/assets/')` en `sw.js` y cobertura `axe-core` E2E sobre tarjetas `ThoughtCard` renderizadas (`insight` + `contrast`). (completado, mergeado en 469d2fb, GH #25; CI en verde con E2E + axe-core; verificado en vivo en Vercel)
- **PR #16b:** profundidad de superficies oscuras en 3 niveles para superficies núcleo de `/app` (Opción A en `RightSidebar`: rail translúcido `slate-950/75` + tarjetas `slate-950/85` con borde degradado y sombras `shadow-xl`; `ThoughtCard`, `ThoughtComposer`, `MobileNav` y drawer/buscadores móviles en `App.tsx`), barra de acciones móvil compacta en una sola fila en `ThoughtCard.tsx` (etiquetas accesibles completas + conteo compacto bajo `sm:`), y aserciones E2E/`axe-core` añadidas (fila de acciones en `mobile-360`, drawer móvil oscuro y `sparkers` en el feed de prueba). (completado, mergeado en 70b96d7, GH #26; CI en verde con E2E + axe-core; verificado en vivo en Vercel)
- **PR #16c:** equilibrio oscuro: superficie oscura compartida equilibrada (`thinkit-card-surface`), paradas de degradado más nítidas en el borde oscuro (`thinkit-gradient-border`), scrollbar interno auto-ocultable estilo Facebook (`thinkit-scrollbar-auto`) en sidebars y drawer móvil, `<main>` y `RightSidebar` ligeramente más translúcidos, paridad en tarjetas de `My Thinkers` y test E2E del hover del scrollbar en `RightSidebar`. (completado, mergeado en 9d5a69c, GH #27; CI en verde con E2E + axe-core; verificado en vivo en Vercel)
- **PR #16d:** homologación de las 7 secciones restantes del menú (`ZeroRollo`, `Demos`, `DailyThink`, `Feedback`, `Inbox`, `Profile`, `ThoughtDetail`) + `axe-core` en `/demos` y `/feedback`. (completado, mergeado en 17efdd1, GH #28; más 2 fixes AA de contraste preexistentes en modo claro en DemoBadge.tsx y DemoSection.tsx; CI pull_request 50362635930 y push 50362532262 en verde; verificado en vivo en Vercel)
- **PR #16e:** homologación de los 6 modales (`Auth`, `Invite`, `Legal`, `OnboardingTour`, `SafetyReport`, `Share`) + `axe-core` en `/privacy`, `/terms` y `AuthModal` oscuro (manteniendo visibles los 3 skips por viewport en el reporte). (completado, mergeado en 40900a8, GH #29; CI pull_request 50370725921 y push 50371944338 en verde; verificado en vivo en Vercel; incluye tabIndex={0} en LegalModal.tsx y waitForFiniteAnimations en smoke.spec.ts)
- **PR #17:** release prep v2.0.0 (CHANGELOG.md, alineación de versiones a 2.0.0 y límites dinámicos en mensajes de video en multimodal.py; 416 en storage_service.py y anillo focus-visible en LegalModal.tsx diferidos a siguientes PRs). (completado, mergeado en 761ccbb, GH #30, tag v2.0.0; CI pull_request 50380272209 y push 50380895002 en verde; verificado en vivo en Vercel y Render)
- **PR #18 (post-v2.0.0):** manejo de HTTP 416 en `inspect_object` (`storage_service.py`) para objetos de 0 bytes y anillo `focus-visible` interno en el scroll de `LegalModal.tsx`. (completado, mergeado en 08fcff6, GH #31; CI pull_request 50403002755 y push 50403386153 en verde; verificado en vivo en Vercel y Render)
- **PR #19 (post-v2.0.0):** espaciado limpio de la flecha (`ChevronDown` + `appearance-none pr-9`) en los 5 `<select>` nativos (`ThoughtComposer.tsx` y `ProfileView.tsx`) y halo degradado oscuro sutil (`thinkit-drawer-surface`) en el drawer móvil (`App.tsx`, `index.css`). (completado, mergeado en ca5c830, GH #32; CI pull_request 50414883002 y push 50415081322 en verde; verificado en vivo en Vercel)
- **PR #20 (post-v2.0.0):** meta `mobile-web-app-capable` en `frontend/index.html` (manteniendo `apple-mobile-web-app-capable` para iOS Safari antiguo), endurecimiento de prompts en `llm_service.py` (sanitización de contenido no confiable, delimitadores `<user_thought>`/`<cross_reference>`, reglas anti-inyección en ES/EN y `num_predict: 600` en Ollama) y tests unitarios en `backend/tests/test_llm_prompt_hardening.py`; la restricción de `SynthesizeRequest.format` a `Literal` queda diferida porque `test_synthesize_user_rate_limits` envía `format: "poem"`. (completado, mergeado en fd6c639, GH #33; CI pull_request 50419765399 y push 50420614256 en verde; verificado en vivo en Vercel y Render, consola en Incógnito limpia)
- **PR #21 (post-v2.0.0, Frente 3A):** renovación de `landing-hero.webp` (73 KB), `landing-video-poster.webp` (26 KB) y `og-image.png` (1200x630 con `favicon.svg` + `Plus Jakarta Sans` + foto humana), más `og:image:type`, manteniendo `landing-preview.png` con la vista real de la interfaz y todos los marcos/gradientes de marca. (completado, mergeado en 8dc4ffc, GH #34; CI pull_request 50429489079 y push 50429750000 en verde)
- **PR #22 (post-v2.0.0, Frente 3B):** demo EN de ~44 s en 1080p30 (intro/outro cálidos, narrativa EN con edge-tts, colchón ambiental con ducking y subtítulos libass en píldora inferior), nuevo `landing-video-poster.webp` 1920x1080 (~48 KB) y `landing-preview.webp` 1280x720 (~55 KB) con vista real de la interfaz, badge de duración `0:44` en ES/EN, manifest y referencias en `.webp`, y retiro de `landing-preview.png`. (completado, mergeado en a006497, GH #35; CI `pull_request` 50444526799 y `push` 50444795657 en verde; verificado en vivo en Vercel y Render, con `thinkit-demo-en.mp4` respondiendo `200 video/mp4` y `11,512,274 B`; `README.md` y `README.es.md` actualizados)
- **PR #23 (post-v2.0.0, Frente 4):** franja realista Privacy-First y FAQ minimalista accesible en la landing (ES/EN): 4 tarjetas honestas de privacidad y control con enlace a la política de privacidad, y acordeón nativo `<details>`/`<summary>` con `thinkit-gradient-border`, `ChevronDown` rotatorio, objetivos táctiles y `focusRing`, sin certificaciones inventadas ni regresiones visuales. (completado, mergeado en 54fb84d, GH #36; CI `pull_request` 50450384038 y `push` 50450627200 en verde; verificado en vivo en Vercel (`LandingPage-lGox82MQ.js`) y Render (`/api/health` 200), con `og-image.png` v3 refrescada en LinkedIn Post Inspector)
- **Cierre operativo (post-PR #23, Frente 4):** 2FA/MFA activado en Vercel, GitHub y la cuenta personal de Supabase; dominio propio y email transaccional en Render pospuestos hasta contar con presupuesto; quedan pendientes la revisión legal de `/privacy` y `/terms` (Ley 81 de 2019 en Panamá / GDPR) y la prueba física en móvil (video `0:44` en Safari iOS/Android + instalación PWA + modo offline).

## 4. Baseline real (`6c4b9d5`)

Medido en la rama `chore/phase-0-governance-baseline` el 2026-12-16, antes de cualquier cambio de Fase 1:

| Check | Comando | Resultado |
| --- | --- | --- |
| Backend tests | `cd backend && uv run pytest -q` | `8 passed, 1 warning in 3.44s` |
| Frontend lint | `cd frontend && npm run lint` (`tsc --noEmit`) | Sin errores ni salida |
| Frontend build | `cd frontend && npm run build` | 2109 módulos; `index.html` 1.97 kB (gzip 0.76 kB), CSS 89.99 kB (gzip 13.10 kB), JS 457.43 kB (gzip 125.70 kB); 565 ms |
| Tamaño de build | `du -sk dist` | `840 KB` |
| Dependencias | `npm audit --omit=dev` | `found 0 vulnerabilities`, exit code 0 |
| RLS en SQL | `grep -inE "row level security|create policy" database/*.sql` | `NO_RLS_FOUND` (no existe RLS todavía; se aborda en PR #3) |

**No verificado** en este baseline: ejecución real de `oxlint`, `ruff`, Vitest, Playwright o CI (aún no existen); build de la imagen `backend/Dockerfile`; estado en vivo de Supabase, Render, Vercel y UptimeRobot; cobertura de tests (no se midió).
