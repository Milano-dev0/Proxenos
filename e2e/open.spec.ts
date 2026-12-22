// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test } from '@playwright/test';
import { sentPolicy } from './helpers';

test('every page links to /open in the menu, and /open has no scripts', async ({ page }) => {
  for (const path of ['/', '/bereken', '/bestaat-niet', '/open']) {
    await page.goto(path);
    await expect(page.getByRole('navigation', { name: 'Hoofdmenu' }).getByRole('link', { name: 'Hoe wij werken' })).toBeVisible();
  }
  expect(await page.locator('script').count()).toBe(0);
  await expect(page.locator('h1')).toHaveText('Hoe wij werken');
});

test('/open shows the security policy that /bereken really has', async ({ page, request }) => {
  await page.goto('/open');
  const shown = await page.locator('#regels dt').allInnerTexts();
  const real = await sentPolicy(request, '/bereken');
  // Astro adds a list of hashes to these two; the page explains them without the hashes
  const short = real.map((d) => (/^(script|style)-src /.test(d) ? d.split(' ')[0] : d));
  expect(shown.map((d) => d.trim()).sort()).toEqual([...short, "frame-ancestors 'none'"].sort());
});

test('/open says from which version each browser works, and links to the test results', async ({ page }) => {
  await page.goto('/open');
  const table = page.getByRole('region', { name: 'Tabel: browsers' });
  for (const name of ['Safari', 'Chrome', 'Firefox', 'Samsung Internet']) await expect(table.getByRole('rowheader', { name })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Bekijk wat we per browser hebben getest' })).toHaveAttribute('href', /docs\/browser-support\.md$/);
});

test('/open: the links to the parts work, and a wide table can be reached and scrolled with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/open');
  const parts = page.getByRole('navigation', { name: 'Op deze pagina' }).getByRole('link');
  expect(await parts.count()).toBe(5);
  for (const href of await parts.evaluateAll((as) => as.map((a) => a.getAttribute('href')!))) await expect(page.locator(href)).toHaveCount(1);
  const tables = page.locator('main table');
  expect(await tables.count()).toBeGreaterThanOrEqual(3);
  for (const t of await tables.all()) {
    const box = t.locator('xpath=ancestor::*[@role="region"]');
    await expect(box).toHaveAttribute('tabindex', '0');
    await expect(box).toHaveAttribute('aria-label', /.+/);
  }
});
