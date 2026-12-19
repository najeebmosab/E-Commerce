// VR-001 and VR-002: no translation key is ever shown, on screen or in the tab title, including
// while the application starts and when translation files are slow or fail.
import { Page, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADMIN_EMAIL, ADMIN_PASSWORD, register, signIn } from './accounts';
import { GALLERY, LANGUAGES, preset, test } from './support';

type Texts = Record<string, unknown>;
const texts = (language: string, feature: string): Texts =>
  JSON.parse(
    readFileSync(join(__dirname, `../../frontend/public/i18n/${feature}/${language}.json`), 'utf8'),
  ) as Texts;

function text(language: string, key: string): string {
  const [feature, ...path] = [key.split('.')[0], ...key.split('.')];
  let node: unknown = texts(language, feature);
  for (const part of path) {
    node = (node as Texts)[part];
  }
  return node as string;
}

const title = (language: string, key: string) => `${text(language, key)} · Tessel`;

/**
 * Records every key that is ever on the page, however briefly: visible text, accessible names and
 * the tab title, from before the application starts.
 */
async function watchForKeys(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const KEY = /(?<![\w@./-])(common|storefront|admin|auth|gallery)(\.[A-Za-z_]\w*)+/g;
    const seen = new Set<string>(JSON.parse(sessionStorage.getItem('e2e-keys') ?? '[]'));
    const look = () => {
      const parts = [document.title, document.body?.innerText ?? ''];
      document
        .querySelectorAll('[aria-label], [placeholder], [title], [alt]')
        .forEach((element) =>
          ['aria-label', 'placeholder', 'title', 'alt'].forEach((name) =>
            parts.push(element.getAttribute(name) ?? ''),
          ),
        );
      for (const found of parts.join(' \n ').match(KEY) ?? []) {
        seen.add(found);
      }
      sessionStorage.setItem('e2e-keys', JSON.stringify([...seen]));
    };
    new MutationObserver(look).observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
  });
  return () => page.evaluate(() => JSON.parse(sessionStorage.getItem('e2e-keys') ?? '[]'));
}

const heading = (page: Page) => page.locator('main h1').first();

async function choose(page: Page, language: string): Promise<void> {
  await page.getByTestId('language-toggle').click();
  await page.locator(`button[lang=${language}]`).click();
}

const PUBLIC_PAGES = [
  ['/', 'storefront.home.pageTitle'],
  ['/products', 'storefront.products.title'],
  ['/products/no-such-product', 'storefront.product.title'],
  ['/sign-in', 'auth.signIn.title'],
  ['/register', 'auth.register.title'],
  ['/forgot-password', 'auth.forgot.title'],
  ['/reset-password', 'auth.reset.title'],
  ['/unauthorized', 'auth.unauthorized.title'],
  ['/no-such-page', 'common.notFound.title'],
] as const;

for (const { code, dir } of LANGUAGES) {
  test(`${code}: every public address has a translated title, directly and after a reload`, async ({
    page,
    allow,
  }) => {
    // There is no such product, which the page says in words.
    allow(404, '/api/v1/products/no-such-product');
    await preset(page, code, 'light');
    const keys = await watchForKeys(page);
    for (const [path, key] of PUBLIC_PAGES) {
      await page.goto(path);
      await expect(page).toHaveTitle(title(code, key));
      await page.reload();
      await expect(page).toHaveTitle(title(code, key));
      await expect(page.locator('html')).toHaveAttribute('dir', dir);
    }
    expect(await keys()).toEqual([]);
  });

  test(`${code}: the administration address sends a visitor to a translated sign-in page`, async ({
    page,
    context,
  }) => {
    await preset(page, code, 'light');
    const keys = await watchForKeys(page);

    await page.goto('/admin');

    await expect(page).toHaveURL('/sign-in?returnUrl=%2Fadmin');
    await expect(heading(page)).toHaveText(text(code, 'auth.signIn.heading'));
    await expect(page.locator('app-notice')).toContainText(text(code, 'auth.signIn.required'));
    await expect(page).toHaveTitle(title(code, 'auth.signIn.title'));
    // A reload that ignores the cache, as Ctrl+F5 does.
    const session = await context.newCDPSession(page);
    await session.send('Page.reload', { ignoreCache: true });
    await expect(heading(page)).toHaveText(text(code, 'auth.signIn.heading'));
    expect(await keys()).toEqual([]);

    // A new tab keeps the language.
    const second = await context.newPage();
    await second.goto('/profile');
    await expect(second).toHaveTitle(title(code, 'auth.signIn.title'));
    await expect(second.locator('html')).toHaveAttribute('lang', code);
    await second.close();
  });
}

test('a first visit is in English, and titles follow language changes and navigation', async ({
  page,
}) => {
  const keys = await watchForKeys(page);
  await page.goto('/sign-in');
  await expect(page).toHaveTitle(title('en', 'auth.signIn.title'));

  for (const language of ['ar', 'he', 'en'] as const) {
    await choose(page, language);
    await expect(page).toHaveTitle(title(language, 'auth.signIn.title'));
    await expect(heading(page)).toHaveText(text(language, 'auth.signIn.heading'));
  }
  for (let round = 0; round < 3; round++) {
    await page
      .getByRole('main')
      .getByRole('link', { name: text('en', 'auth.signIn.create') })
      .click();
    await expect(page).toHaveTitle(title('en', 'auth.register.title'));
    await page
      .getByRole('main')
      .getByRole('link', { name: text('en', 'auth.signIn.submit') })
      .click();
    await expect(page).toHaveTitle(title('en', 'auth.signIn.title'));
  }
  await page.goBack();
  await expect(page).toHaveTitle(title('en', 'auth.register.title'));
  expect(await keys()).toEqual([]);
});

test('signed-in pages have translated titles, also in the other languages', async ({ page }) => {
  const keys = await watchForKeys(page);
  await register(page);
  await expect(page).toHaveTitle(title('en', 'auth.profile.title'));
  await page.goto('/admin');
  await expect(page).toHaveURL('/unauthorized');
  await expect(page).toHaveTitle(title('en', 'auth.unauthorized.title'));
  await page.goto('/profile');
  await choose(page, 'ar');
  await expect(page).toHaveTitle(title('ar', 'auth.profile.title'));
  await page.reload();
  await expect(page).toHaveTitle(title('ar', 'auth.profile.title'));
  expect(await keys()).toEqual([]);
});

test('the administration page has a translated title', async ({ page }) => {
  await preset(page, 'he', 'light');
  const keys = await watchForKeys(page);
  await page.goto('/sign-in?returnUrl=%2Fadmin');
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page).toHaveURL('/admin');
  await expect(page).toHaveTitle(title('he', 'admin.dashboard.title'));
  expect(await keys()).toEqual([]);
});

test('the component gallery has a translated title in every language', async ({ page }) => {
  const keys = await watchForKeys(page);
  await page.goto(GALLERY);
  await expect(page).toHaveTitle('Component gallery · Tessel');
  await choose(page, 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page).not.toHaveTitle(/Component gallery|gallery\./);
  await choose(page, 'en');
  await expect(page).toHaveTitle('Component gallery · Tessel');
  expect(await keys()).toEqual([]);
});

test('slow translation files delay the page but never show keys', async ({ page }) => {
  await preset(page, 'ar', 'light');
  const keys = await watchForKeys(page);
  await page.route('**/i18n/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.continue();
  });

  await page.goto('/admin');

  await expect(heading(page)).toHaveText(text('ar', 'auth.signIn.heading'));
  expect(await keys()).toEqual([]);
});

/** Makes the chosen translation files fail, the given number of times each. */
async function breakFiles(page: Page, pattern: RegExp, times = Infinity): Promise<() => void> {
  const failures = new Map<string, number>();
  let broken = true;
  await page.route('**/i18n/**', (route) => {
    const url = route.request().url();
    const count = failures.get(url) ?? 0;
    if (broken && pattern.test(url) && count < times) {
      failures.set(url, count + 1);
      return route.abort();
    }
    return route.continue();
  });
  return () => (broken = false);
}

test.describe('when translation files fail', () => {
  // The browser reports each refused request; that is what is being tested.
  test.use({
    problems: [
      async ({ page }, use) => {
        const scriptErrors: string[] = [];
        page.on('pageerror', (error) => scriptErrors.push(error.message));
        await use(scriptErrors);
        expect(scriptErrors).toEqual([]);
      },
      { auto: true },
    ],
  });

  test('one lost file is asked for again (the original report)', async ({ page }) => {
    const keys = await watchForKeys(page);
    await breakFiles(page, /auth\/en\.json/, 1);

    await page.goto('/admin');

    await expect(heading(page)).toHaveText(text('en', 'auth.signIn.heading'));
    await expect(page).toHaveTitle(title('en', 'auth.signIn.title'));
    expect(await keys()).toEqual([]);
  });

  for (const code of ['ar', 'he'] as const) {
    test(`${code}: falls back to English, then recovers when chosen again`, async ({ page }) => {
      await preset(page, code, 'light');
      const keys = await watchForKeys(page);
      const repair = await breakFiles(page, new RegExp(`/${code}\\.json`));

      await page.goto('/sign-in');

      await expect(heading(page)).toHaveText(text('en', 'auth.signIn.heading'));
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
      await expect(page.getByTestId('toast')).toContainText(
        text('en', 'common.ui.failure.language'),
      );
      expect(await page.evaluate(() => localStorage.getItem('lang'))).toBe(code);

      repair();
      await choose(page, code);
      await expect(heading(page)).toHaveText(text(code, 'auth.signIn.heading'));
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      expect(await keys()).toEqual([]);
    });
  }

  test('a failed language change stays in the current language', async ({ page }) => {
    const keys = await watchForKeys(page);
    await page.goto('/sign-in');
    await expect(heading(page)).toHaveText(text('en', 'auth.signIn.heading'));
    const repair = await breakFiles(page, /\/he\.json/);

    await choose(page, 'he');

    await expect(page.getByTestId('toast')).toContainText(text('en', 'common.ui.failure.language'));
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(heading(page)).toHaveText(text('en', 'auth.signIn.heading'));
    repair();
    await choose(page, 'he');
    await expect(heading(page)).toHaveText(text('he', 'auth.signIn.heading'));
    expect(await keys()).toEqual([]);
  });

  test('with no texts at all, says so in words and can try again', async ({ page }) => {
    await preset(page, 'ar', 'light');
    const keys = await watchForKeys(page);
    const repair = await breakFiles(page, /i18n/);

    await page.goto('/sign-in');

    await expect(page.getByRole('alert')).toContainText('تعذّر تحميل الصفحة');
    await expect(page).toHaveTitle('Tessel');
    expect(await keys()).toEqual([]);

    repair();
    await page.getByRole('button', { name: 'أعد المحاولة' }).click();
    await expect(heading(page)).toHaveText(text('ar', 'auth.signIn.heading'));
  });
});

test('a registration form tells password managers which field is which', async ({ page }) => {
  await page.goto('/register');
  await expect(page.locator('input[name=email]')).toHaveAttribute('autocomplete', 'username');
  await expect(page.locator('input[name=password]')).toHaveAttribute(
    'autocomplete',
    'new-password',
  );

  await page.goto('/sign-in');
  await expect(page.locator('input[name=email]')).toHaveAttribute('autocomplete', 'username');
  await expect(page.locator('input[name=password]')).toHaveAttribute(
    'autocomplete',
    'current-password',
  );

  await page.goto('/forgot-password');
  await expect(page.locator('input[name=email]')).toHaveAttribute('autocomplete', 'username');

  await page.goto('/reset-password?email=someone%40example.com&token=sample');
  const account = page.locator('input[name=username]');
  await expect(account).toHaveValue('someone@example.com');
  await expect(account).toHaveAttribute('autocomplete', 'username');
  await expect(account).toHaveAttribute('tabindex', '-1');
  for (const name of ['password', 'again']) {
    await expect(page.locator(`input[name=${name}]`)).toHaveAttribute(
      'autocomplete',
      'new-password',
    );
  }
});

// A value put into the wrong field, as autofill did in the owner's browser, is refused before
// anything is sent.
for (const path of ['/sign-in', '/register', '/forgot-password']) {
  test(`${path} refuses something that is not an email address`, async ({ page }) => {
    let sent = 0;
    page.on('request', (request) => {
      if (/\/api\/v1\/auth\/(login|register|forgot-password)$/.test(request.url())) {
        sent++;
      }
    });
    await page.goto(path);
    const email = page.locator('input[name=email]');
    await email.fill('Not-An-Address-93!');
    await email.blur();
    await page.locator('main button[type=submit]').click();

    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#email-error')).toContainText('Enter a valid email address.');
    expect(sent).toBe(0);
  });
}
