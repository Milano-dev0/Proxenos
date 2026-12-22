// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test } from '@playwright/test';

test('/privacy answers every question art. 13 AVG asks, in this order', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.locator('main h2')).toHaveText([
    'Wie zijn wij?',
    'Wat gebeurt er met je getallen?',
    'Welke gegevens worden wel verwerkt?',
    'Wie krijgt ze?',
    'Hoe lang?',
    'Cookies en opslag',
    'Jouw rechten',
    'Klacht',
  ]);
  await expect(page.locator('main')).toContainText(/Versie \d+, \d{1,2} [a-z]+ \d{4}/);
  await expect(page.locator('main a[href^="https://www.cloudflare.com/privacypolicy/"]')).toBeVisible();
  await expect(page.locator('main a[href*="autoriteitpersoonsgegevens.nl"]')).toBeVisible();
  await expect(page.locator('main')).toContainText('1 jaar');
});

test('/contact shows every business detail', async ({ page }) => {
  await page.goto('/contact');
  await expect(page.locator('main dl dt')).toHaveText(['Naam', 'Adres', 'E-mail', 'Telefoon', 'KvK-nummer', 'Btw-id']);
  for (const value of await page.locator('main dl dd').allInnerTexts()) expect(value.trim()).not.toBe('');
});

test('/disclaimer says what the outcome is and is not', async ({ page }) => {
  await page.goto('/disclaimer');
  await expect(page.locator('main')).toContainText('schatting');
  await expect(page.locator('main')).toContainText('geen financieel of juridisch advies');
  await expect(page.locator('main a[href="/open#rekenen"]')).toBeVisible();
});

for (const path of ['/privacy', '/contact', '/disclaimer']) {
  test(`${path}: no scripts and one h1`, async ({ page }) => {
    expect((await page.goto(path))!.status()).toBe(200);
    expect(await page.locator('script').count()).toBe(0);
    await expect(page.locator('h1')).toHaveCount(1);
  });
}
