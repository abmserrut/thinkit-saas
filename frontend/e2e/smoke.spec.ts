import { test, expect, type Page, type Route } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PUBLIC_ROUTES = ['/', '/app', '/demos', '/feedback', '/privacy', '/terms'] as const;
type PublicRoute = (typeof PUBLIC_ROUTES)[number];

const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];

type AxeAnalysis = Awaited<ReturnType<AxeBuilder['analyze']>>;

const MEDIA_CAPABILITIES = {
  video_enabled: false,
  provider: 'none',
  max_video_bytes: 15 * 1024 * 1024,
  max_video_duration_sec: 60,
  allowed_mime_types: ['video/mp4', 'video/webm'],
  public_only: true,
};

const STUB_AUTHOR_BASE = {
  avatar: '',
  coverUrl: '',
  bio: 'Perfil de prueba offline para cobertura E2E.',
  roleTag: 'Thinker',
  followingCount: 0,
  followersCount: 0,
  sparksReceived: 0,
  isFollowing: false,
  isDemo: false,
  joinedAt: '2026-01-15T12:00:00.000Z',
};

const STUB_PUBLIC_THOUGHTS = [
  {
    id: 'stub-thought-insight',
    author: {
      ...STUB_AUTHOR_BASE,
      id: 'stub-author-insight',
      name: 'Ada Stub',
      handle: '@ada_stub',
    },
    isMine: false,
    originalThought: 'La claridad nace de escribir una idea antes de defenderla.',
    moodTag: '🧘 Calma',
    crossedWith: null,
    aiSynthesizedOutput: 'Ordena la idea en una frase y comparte el contexto que falta.',
    outputFormat: 'insight',
    imageUrl: null,
    videoUrl: null,
    videoPosterUrl: null,
    videoDurationSec: null,
    isZeroRollo: false,
    isAnonymous: false,
    isPrivate: false,
    isArchived: false,
    sparksCount: 4,
    sparkers: [{ id: 'stub-sparker-1', name: 'Eva Stub', handle: '@eva_stub', avatar: '' }],
    bouncesCount: 1,
    hasSparked: false,
    hasBounced: false,
    createdAt: '2026-11-20T15:30:00.000Z',
    comments: [],
  },
  {
    id: 'stub-thought-contrast',
    author: {
      ...STUB_AUTHOR_BASE,
      id: 'stub-author-contrast',
      name: 'Marco Stub',
      handle: '@marco_stub',
    },
    isMine: false,
    originalThought: 'Un marco crítico convierte una certeza cómoda en una pregunta útil.',
    moodTag: '🤔 Duda',
    crossedWith: {
      type: 'dataset',
      sourceName: 'Sesgo de confirmación',
      thoughtText: 'Buscamos datos que confirman lo que ya creemos.',
    },
    aiSynthesizedOutput: 'El contraste también revela el marco que aún no nombras.',
    outputFormat: 'contrast',
    imageUrl: null,
    videoUrl: null,
    videoPosterUrl: null,
    videoDurationSec: null,
    isZeroRollo: false,
    isAnonymous: false,
    isPrivate: false,
    isArchived: false,
    sparksCount: 7,
    sparkers: [],
    bouncesCount: 2,
    hasSparked: false,
    hasBounced: false,
    createdAt: '2026-11-21T09:10:00.000Z',
    comments: [],
  },
] as const;

function trackPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(`pageerror: ${error.message}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`console.error: ${message.text()}`);
    }
  });
  return errors;
}

function formatViolations(violations: AxeAnalysis['violations']): string {
  if (violations.length === 0) return 'No axe violations';
  return violations
    .map((violation) => {
      const nodes = violation.nodes
        .map((node) => `    target=${JSON.stringify(node.target)} html=${node.html}`)
        .join('\n');
      return `[${violation.id}] impact=${violation.impact ?? 'unknown'} help=${violation.help}\n${nodes}`;
    })
    .join('\n\n');
}

async function stubApi(route: Route, thoughts: readonly unknown[] = []): Promise<void> {
  const request = route.request();
  const url = new URL(request.url());
  const path = url.pathname;

  if (path === '/api/auth/me') {
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Not authenticated' }),
    });
    return;
  }

  let payload: unknown = [];
  if (path === '/api/auth/capabilities') {
    payload = { email_enabled: false };
  } else if (path === '/api/media/capabilities') {
    payload = MEDIA_CAPABILITIES;
  } else if (path === '/api/safety/relations') {
    payload = { blocked: [], muted: [] };
  } else if (path === '/api/thoughts') {
    payload = thoughts;
  }

  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(payload),
  });
}

async function installOfflineStubs(page: Page, thoughts: readonly unknown[] = []): Promise<void> {
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      await route.continue();
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      await route.fallback();
      return;
    }
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      await route.continue();
      return;
    }
    if (request.resourceType() === 'image') {
      await route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>',
      });
      return;
    }
    await route.abort();
  });

  await page.route(/\/api\//, async (route) => {
    await stubApi(route, thoughts);
  });
}

async function preparePage(
  page: Page,
  theme?: Theme,
  options?: { thoughts?: readonly unknown[] },
): Promise<void> {
  await page.addInitScript((selectedTheme: Theme | null) => {
    try {
      localStorage.setItem('thinkit_mvp_tour_seen_v1', '1');
      if (selectedTheme) {
        localStorage.setItem('thinkit_theme', selectedTheme);
      }
    } catch {
      // ignore storage errors in test bootstrap
    }
  }, theme ?? null);
  await installOfflineStubs(page, options?.thoughts);
}

async function waitForRouteReady(page: Page, route: PublicRoute): Promise<void> {
  switch (route) {
    case '/': {
      const heading = page.locator('h1');
      await expect(heading).toBeVisible();
      await expect
        .poll(() =>
          heading.evaluate((element) => {
            const parent = element.parentElement;
            return parent ? getComputedStyle(parent).opacity : '1';
          }),
        )
        .toBe('1');
      break;
    }
    case '/app':
      await expect(page.getByText('No encontramos pensamientos aquí')).toBeVisible();
      break;
    case '/demos':
      await expect(page.getByRole('heading', { name: 'Espacio de ejemplos' })).toBeVisible();
      await expect(
        page.getByText('No hay perfiles de ejemplo disponibles ahora mismo.'),
      ).toBeVisible();
      break;
    case '/feedback':
      await expect(page.getByRole('heading', { name: 'Feedback y Ayuda' })).toBeVisible();
      break;
    case '/privacy':
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Política de privacidad' })).toBeVisible();
      break;
    case '/terms':
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Términos de uso' })).toBeVisible();
      break;
  }
}

async function waitForLandingMotion(page: Page): Promise<void> {
  const featuresSection = page.locator('section[aria-labelledby="landing-features-title"]');
  await featuresSection.scrollIntoViewIfNeeded();
  await expect(featuresSection.locator('.grid > div')).toHaveCount(4);
  await expect
    .poll(() =>
      featuresSection.locator('.grid > div').evaluateAll((nodes) =>
        nodes.every((node) => getComputedStyle(node).opacity === '1'),
      ),
    )
    .toBe(true);

  const previewSection = page.locator('section[aria-labelledby="landing-preview-title"]');
  await previewSection.scrollIntoViewIfNeeded();
  await expect(previewSection.locator(':scope > div')).toHaveCount(1);
  await expect
    .poll(() =>
      previewSection.locator(':scope > div').evaluateAll((nodes) =>
        nodes.every((node) => getComputedStyle(node).opacity === '1'),
      ),
    )
    .toBe(true);
}

async function waitForFiniteAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity);
    await Promise.all(finite.map((animation) => animation.finished.catch(() => undefined)));
  });
}

test('public routes render without horizontal overflow or runtime errors', async ({ page }) => {
  const errors = trackPageErrors(page);
  await preparePage(page);

  for (const route of PUBLIC_ROUTES) {
    await page.goto(route);
    await waitForRouteReady(page, route);
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth, `${route} overflows horizontally at ${innerWidth}px`).toBeLessThanOrEqual(
      innerWidth + 1,
    );
  }

  expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([]);
});

test('landing language, theme, and sections are interactive', async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await preparePage(page);
  await page.goto('/');
  await waitForRouteReady(page, '/');

  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'es');

  const langToggleEs = page.getByRole('button', {
    name: 'Cambiar idioma entre español e inglés',
  });
  await expect(langToggleEs).toBeVisible();
  await langToggleEs.click();
  await expect(html).toHaveAttribute('lang', 'en');

  const langToggleEn = page.getByRole('button', {
    name: 'Switch language between Spanish and English',
  });
  await expect(langToggleEn).toBeVisible();
  await langToggleEn.click();
  await expect(html).toHaveAttribute('lang', 'es');

  expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(false);
  await page.getByRole('button', { name: 'Cambiar a modo oscuro' }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(true);
  await page.getByRole('button', { name: 'Cambiar a modo claro' }).click();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(false);

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Pensamientos claros, sin ruido ni poses.',
  );
  await expect(
    page.getByRole('heading', { name: 'Diseñado para pensar con calma' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Explora sin crear cuenta' })).toBeVisible();

  await waitForLandingMotion(page);
  await expect(page.locator('section[aria-labelledby="landing-features-title"]')).toBeVisible();
  await expect(page.locator('section[aria-labelledby="landing-preview-title"]')).toBeVisible();

  expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([]);
});

test('mobile drawer is a dialog with Escape close and focus restoration', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'desktop-1280', 'Mobile drawer only exists below md breakpoint');
  const errors = trackPageErrors(page);
  await preparePage(page);
  await page.goto('/app');
  await waitForRouteReady(page, '/app');

  const menuButton = page.getByRole('button', { name: 'Menú', exact: true });
  await expect(menuButton).toBeVisible();
  await menuButton.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(menuButton).toBeFocused();

  expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([]);
});

const AXE_ROUTES: readonly PublicRoute[] = ['/', '/app', '/demos', '/feedback', '/privacy', '/terms'];

for (const route of AXE_ROUTES) {
  for (const theme of THEMES) {
    test(`axe-core WCAG 2.0/2.1 AA on ${route} (${theme})`, async ({ page }) => {
      const errors = trackPageErrors(page);
      await preparePage(page, theme);
      await page.goto(route);
      await waitForRouteReady(page, route);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(theme === 'dark');

      if (route === '/') {
        await waitForLandingMotion(page);
        await page.evaluate(() => window.scrollTo(0, 0));
      }

      await waitForFiniteAnimations(page);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      expect(results.violations, formatViolations(results.violations)).toEqual([]);
      expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([]);
    });
  }
}

for (const theme of THEMES) {
  test(`axe-core WCAG 2.0/2.1 AA on /app populated feed (${theme})`, async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await preparePage(page, theme, { thoughts: STUB_PUBLIC_THOUGHTS });
    await page.goto('/app');

    const [insightPost, contrastPost] = STUB_PUBLIC_THOUGHTS;
    await expect(page.getByText(insightPost.originalThought, { exact: true })).toBeVisible();
    await expect(page.getByText(contrastPost.originalThought, { exact: true })).toBeVisible();
    await expect(page.getByText(insightPost.aiSynthesizedOutput, { exact: true })).toBeVisible();
    await expect(page.getByText(contrastPost.aiSynthesizedOutput, { exact: true })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(theme === 'dark');

    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(
      scrollWidth,
      `/app populated feed overflows horizontally at ${innerWidth}px`,
    ).toBeLessThanOrEqual(innerWidth + 1);

    if (testInfo.project.name === 'mobile-360') {
      const cards = page.locator('article');
      await expect(cards).toHaveCount(2);
      for (let index = 0; index < 2; index += 1) {
        const card = cards.nth(index);
        const sparkButton = card.getByRole('button', { name: /^\d+\s+chispa/i });
        const shareButton = card.getByRole('button', { name: /compartir/i });
        await expect(sparkButton).toBeVisible();
        await expect(shareButton).toBeVisible();
        const sparkBox = await sparkButton.boundingBox();
        const shareBox = await shareButton.boundingBox();
        if (!sparkBox || !shareBox) {
          throw new Error(`Missing action button boxes on article ${index}`);
        }
        const sparkCenterY = sparkBox.y + sparkBox.height / 2;
        const shareCenterY = shareBox.y + shareBox.height / 2;
        expect(
          Math.abs(shareCenterY - sparkCenterY),
          `Article ${index} action bar wrapped onto multiple rows`,
        ).toBeLessThanOrEqual(6);
        expect(shareBox.x + shareBox.width).toBeLessThanOrEqual(innerWidth);
      }
    }

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(results.violations, formatViolations(results.violations)).toEqual([]);
    expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([]);
  });
}

test('axe-core WCAG 2.0/2.1 AA on /app mobile drawer (dark)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop-1280', 'Mobile drawer only exists below md breakpoint');
  const errors = trackPageErrors(page);
  await preparePage(page, 'dark');
  await page.goto('/app');
  await waitForRouteReady(page, '/app');

  const menuButton = page.getByRole('button', { name: 'Menú', exact: true });
  await expect(menuButton).toBeVisible();
  await menuButton.click();

  const dialog = page.locator('[role="dialog"]');
  await expect(dialog).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(results.violations, formatViolations(results.violations)).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([]);
});

test('sidebar scrollbar stays transparent when idle and activates on hover (dark)', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile-360', 'Sidebars are hidden below md/lg breakpoints');
  const errors = trackPageErrors(page);
  await preparePage(page, 'dark');
  await page.goto('/app');
  await waitForRouteReady(page, '/app');
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(true);

  await page.mouse.move(4, 4);

  const rightAside = page.locator('aside.thinkit-scrollbar-auto').last();
  await expect(rightAside).toBeVisible();

  const readScrollbarColor = () =>
    rightAside.evaluate((element) => getComputedStyle(element).scrollbarColor);

  const idleColor = await readScrollbarColor();
  expect(
    idleColor === 'rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)' || idleColor === 'transparent transparent',
    `Expected transparent idle scrollbar-color, received: ${idleColor}`,
  ).toBe(true);

  await rightAside.hover({ position: { x: 12, y: 12 } });
  await expect.poll(readScrollbarColor).not.toBe(idleColor);

  await page.mouse.move(4, 4);
  await expect.poll(readScrollbarColor).toBe(idleColor);

  expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([]);
});

test('axe-core WCAG 2.0/2.1 AA on AuthModal (dark)', async ({ page }) => {
  const errors = trackPageErrors(page);
  await preparePage(page, 'dark');
  await page.goto('/feedback');
  await waitForRouteReady(page, '/feedback');

  await page.locator('main').getByRole('button', { name: 'Iniciar sesión' }).click();

  const dialog = page.locator('[role="dialog"][aria-labelledby="auth-modal-title"]');
  await expect(dialog).toBeVisible();

  const results = await new AxeBuilder({ page })
    .include('[role="dialog"][aria-labelledby="auth-modal-title"]')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(results.violations, formatViolations(results.violations)).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  expect(errors, `Unexpected page errors:\n${errors.join('\n')}`).toEqual([]);
});
