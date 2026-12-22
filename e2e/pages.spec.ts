// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test } from '@playwright/test';
import { missingBusinessDetails } from '../src/config/business';
import { CSP_DIRECTIVES } from '../src/config/csp';
import { sentPolicy, seriousViolations, TEXT_PAGES } from './helpers';

test('the home page has no scripts, one h1, a working skip link and a link to the calculator', async ({ page, isMobile, browserName }) => {
  await page.goto('/');
  expect(await page.locator('script').count()).toBe(0);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('main a[href="/bereken"]')).toBeVisible();
  test.skip(isMobile, 'no Tab key on a phone');
  const skip = page.getByRole('link', { name: 'Ga naar inhoud' });
  // WebKit skips links on Tab (Safari's default), and Playwright's WebKit ignores Alt+Tab: focus it directly there
  if (browserName === 'webkit') await skip.focus();
  else await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('an unknown address gets a page that helps', async ({ page }) => {
  const response = await page.goto('/bestaat-niet');
  expect(response!.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Deze pagina bestaat niet');
  await expect(page.locator('main a[href="/"]')).toBeVisible();
  await expect(page.locator('main a[href="/bereken"]')).toBeVisible();
  expect(await page.locator('script').count()).toBe(0);
});

for (const path of [...TEXT_PAGES, '/bereken', '/bestaat-niet']) {
  test(`${path}: carries the security policy`, async ({ request }) => {
    expect(await sentPolicy(request, path)).toEqual(expect.arrayContaining([...CSP_DIRECTIVES]));
  });

  test(`${path}: no serious accessibility problems @a11y`, async ({ page }) => {
    await page.goto(path);
    expect(await seriousViolations(page)).toEqual([]);
  });

  test(`${path}: the footer credits every data source and has no broken version link`, async ({ page }) => {
    await page.goto(path);
    for (const name of ['Energy-Charts.info', 'PVGIS', '4TU.ResearchData', 'CBS']) {
      await expect(page.getByRole('contentinfo').getByRole('link', { name })).toBeVisible();
    }
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'CC BY 4.0' }).first()).toBeVisible();
    await expect(page.getByRole('contentinfo')).toContainText('Onze eigen teksten: CC BY 4.0');
    await expect(page.locator('a[href*="undefined"]')).toHaveCount(0);
  });

  test(`${path}: no space is missing between two sentences`, async ({ page }) => {
    await page.goto(path);
    const glued = await page.locator('main p, main li:not(:has(p, ul)), footer p').evaluateAll((els) => els.map((e) => e.textContent!).filter((t) => /[a-z][.?!][A-Z]/.test(t)));
    expect(glued).toEqual([]);
  });

  test(`${path}: fits a 320 px wide screen and shows the banner while business details are missing`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await expect(page.locator('.bg-banner')).toHaveCount(missingBusinessDetails().length > 0 ? 1 : 0);
  });

  test(`${path}: links to the pages about this site`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('navigation', { name: 'Hoofdmenu' }).getByRole('link', { name: 'Check je contract' })).toHaveAttribute('href', '/contract');
    const links = page.getByRole('navigation', { name: 'Over deze site' }).getByRole('link');
    await expect(links).toHaveText(['Check je contract', 'Privacy', 'Disclaimer', 'Toegankelijkheid', 'Contact']);
  });
}

test('in forced colours the main button still looks like a button', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours');
  await page.emulateMedia({ forcedColors: 'active' });
  for (const path of ['/', '/bereken']) {
    await page.goto(path);
    const button = page.locator('main .bg-accent').first();
    expect(await button.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('2px');
  }
});
