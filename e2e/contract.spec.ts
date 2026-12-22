// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test } from '@playwright/test';
import { day } from '../src/app/assumptions';
import { CONTRACT_POINTS } from '../src/config/contract';

test('/contract shows every point with its sources and check dates, without scripts', async ({ page }) => {
  await page.goto('/contract');
  expect(await page.locator('script').count()).toBe(0);
  await expect(page.locator('h1')).toHaveText('Check je contract');
  await expect(page.locator('main ol > li')).toHaveCount(CONTRACT_POINTS.length);
  for (const p of CONTRACT_POINTS) {
    const item = page.locator(`#${p.id}`);
    await expect(item.getByRole('heading', { name: p.title })).toBeVisible();
    for (const s of p.sources) {
      await expect(item.locator(`a[href="${s.url}"]`)).toHaveText(s.name);
      await expect(item).toContainText(`gecheckt op ${day(s.checkedOn)}`);
    }
  }
});

test('the home page links to /contract', async ({ page }) => {
  await page.goto('/');
  await page.locator('main a[href="/contract"]').click();
  await expect(page.locator('h1')).toHaveText('Check je contract');
});
