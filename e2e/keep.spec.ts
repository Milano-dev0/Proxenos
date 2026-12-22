// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test, type Page } from '@playwright/test';
import { expectResult, fillReference, open, seriousViolations, verdict } from './helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const SAVE = 'Bewaar mijn invoer op dit apparaat';
const FORGET = 'Verwijder mijn bewaarde invoer';
const COPY = 'Kopieer link met mijn invoer';
const normal = (page: Page) => page.getByLabel('Stroom van het net, normaal tarief');
const stored = (page: Page) => page.evaluate(() => Object.keys(localStorage));

/** The clipboard can't be read in every browser: catch what the page writes to it. */
async function catchCopy(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void ((window as Window & { copied?: string }).copied = t) } });
  });
  return () => page.evaluate(() => (window as Window & { copied?: string }).copied!);
}

test('nothing is saved until you ask for it, and deleting it is as easy', async ({ page }) => {
  await open(page);
  await expect(button(page, FORGET)).toHaveCount(0);
  await fillReference(page);
  await button(page, 'Bereken').click();
  await expectResult(page);
  expect(await stored(page)).toEqual([]);

  await button(page, SAVE).click();
  await expect(page.getByText('Bewaard op dit apparaat.')).toBeVisible();
  expect(await stored(page)).toEqual(['proxenos-invoer']);
  await normal(page).fill('9999');
  await expect(page.getByText('Bewaard op dit apparaat.')).toHaveCount(0); // no longer true for what is on screen

  await open(page);
  await expect(normal(page)).toHaveValue('1600');
  await expect(page.getByLabel('Vermogen van je panelen')).toHaveValue('4,5');
  await expect(page.getByText('We hebben je bewaarde getallen ingevuld.')).toBeVisible();

  await button(page, FORGET).click();
  await expect(page.getByText('Verwijderd.')).toBeFocused(); // the button is gone
  expect(await stored(page)).toEqual([]);
  await open(page);
  await expect(normal(page)).toHaveValue('');
});

test('a link fills in the form, calculates nothing and leaves the address and what was saved alone', async ({ page }) => {
  const copied = await catchCopy(page);
  await open(page);
  await normal(page).fill('1234');
  await button(page, SAVE).click();
  await fillReference(page);
  await button(page, COPY).click();
  await expect(page.getByText('Link gekopieerd.')).toBeVisible();
  const link = await copied();
  expect(new URL(link).hash).toContain('importNormal=1600');

  await page.goto('/');
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(link);
  await page.locator('[data-ready]').waitFor();
  await expect(normal(page)).toHaveValue('1600');
  await expect(page.getByText('We hebben de getallen uit de link ingevuld.')).toBeVisible();
  await expect(verdict(page)).toHaveText('');
  expect(new URL(page.url()).hash).toBe('');
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.filter((u) => /1600|importNormal/.test(u.split('#')[0]))).toEqual([]);

  await open(page);
  await expect(normal(page)).toHaveValue('1234'); // the saved input is still there
});

test('a link also works in a tab that is already open, and other # links change nothing', async ({ page }) => {
  await open(page);
  await fillReference(page);
  await normal(page).fill('');
  await button(page, 'Bereken').click();
  await page.locator('a[href="#importNormal"]').click();
  await expect(page.getByLabel('Teruggeleverd')).toHaveValue('3200');

  await page.evaluate(() => (location.hash = 'v=1&importNormal=777'));
  await expect(normal(page)).toHaveValue('777');
  await expect(page.getByLabel('Teruggeleverd')).toHaveValue('');
  expect(new URL(page.url()).hash).toBe('');
});

test('an assumption from a link is on screen before you calculate, and a wrong one can be corrected', async ({ page }) => {
  await page.goto('/bereken#v=1&edits.roundTrip=20&washKwh=1,4');
  await page.locator('[data-ready]').waitFor();
  await expect(page.getByText(/eigen waarden.*rendement van de batterij, verbruik per wasbeurt/i)).toBeVisible();
  const field = page.getByLabel('Rendement van de batterij');
  await expect(field).toHaveValue('20');
  await expect(page.getByLabel('Verbruik per wasbeurt')).toHaveValue('1,4');
  await fillReference(page);
  await button(page, 'Bereken').click();
  await expect(field).toBeFocused();
  await field.fill(''); // emptying it must not take the field away
  await field.fill('90');
  await button(page, 'Bereken').click();
  await expectResult(page);
  await expect(page.getByLabel('Rendement van de batterij')).toHaveCount(1);
});

test('a link opened during a calculation does not get the result of the old numbers', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.context().route('**/data/*.json', async (route) => {
    await held;
    await route.continue();
  });
  await open(page);
  await fillReference(page);
  await button(page, 'Bereken').click();
  await expect(verdict(page)).toContainText('Bezig');
  await page.evaluate(() => (location.hash = 'v=1&importNormal=9000'));
  await expect(normal(page)).toHaveValue('9000');
  await expect(verdict(page)).toHaveText('');
  const loaded = page.waitForResponse('**/data/*.json').catch(() => null); // the worker's own request may not show up here
  release();
  await Promise.race([loaded, page.waitForTimeout(1000)]);
  await page.waitForTimeout(1500);
  await expect(verdict(page)).toHaveText('');
  await expect(page.getByRole('heading', { name: 'Alle opties' })).toHaveCount(0);
});

test('without access to the clipboard you can copy the link yourself', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await open(page);
  await fillReference(page);
  await button(page, COPY).click();
  await expect(page.getByText('Kopiëren lukt niet.')).toBeVisible();
  await expect(page.getByLabel('Link met je invoer')).toHaveValue(/#v=1&importNormal=1600/);
});

test('without storage the calculator works and says that saving failed', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await open(page);
  await button(page, SAVE).click();
  await expect(page.getByText('Bewaren lukt niet in deze browser.')).toBeVisible();
  await expect(button(page, FORGET)).toHaveCount(0);
});

test('saving and sharing: accessible, big enough to tap and no sideways scrolling at 320 px @a11y', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  await fillReference(page);
  await button(page, SAVE).click();
  await button(page, COPY).click();
  await expect(page.getByLabel('Link met je invoer')).toBeVisible();
  for (const name of [SAVE, FORGET, COPY]) expect((await button(page, name).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await seriousViolations(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
