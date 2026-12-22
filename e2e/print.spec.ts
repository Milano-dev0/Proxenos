// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test, type Page } from '@playwright/test';
import { ITEMS } from '../src/app/assumptions';
import { expectResult, fillReference, open, verdict } from './helpers';

const A4 = { width: 718, height: 1000 }; // the paper less normal margins

async function result(page: Page) {
  await page.setViewportSize(A4);
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken', exact: true }).click();
  await expectResult(page);
}
const fire = (page: Page, event: 'beforeprint' | 'afterprint') => page.evaluate((e) => void window.dispatchEvent(new Event(e)), event);
const openDetails = (page: Page) => page.locator('details[open]').count();

test('print shows the advice first, then the options, the figures and every assumption', async ({ page }) => {
  await result(page);
  await fire(page, 'beforeprint');
  await page.emulateMedia({ media: 'print' });

  for (const t of ['Niets doen', 'Verbruik verschuiven', 'Dynamisch contract', 'Thuisbatterij', 'Een jaar wachten'])
    await expect(page.getByRole('heading', { name: t, exact: true })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Zonnestroom (kW)' })).toBeVisible();
  for (const i of ITEMS) await expect(page.getByText(`Wij rekenen met ${i.now}.`).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Vaste waarden' })).toBeVisible();
  await expect(page.getByLabel('Stroom van het net, normaal tarief')).toBeVisible();

  const top = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!.y;
  expect(await top(verdict(page))).toBeLessThan(await top(page.locator('form')));

  await expect(page.getByRole('button').filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole('navigation').filter({ visible: true })).toHaveCount(0);
  await expect(page.locator('figure')).toBeHidden();
  await expect(page.getByLabel('Rendement van de batterij', { exact: true })).toBeHidden(); // empty: our value is in the text above it
  await expect(page.getByText('Je invoer bewaren of delen')).toBeHidden();
  await expect(page.getByText('Hoeveel kWh je per jaar van het net haalt.')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(A4.width);
});

test('printing opens what is folded, and folds it again', async ({ page }) => {
  await result(page);
  await page.getByText('De cijfers als tabel').click();
  expect(await openDetails(page)).toBe(1);
  await fire(page, 'beforeprint');
  await fire(page, 'beforeprint'); // some browsers send it twice
  expect(await openDetails(page)).toBe(2);
  await fire(page, 'afterprint');
  expect(await openDetails(page)).toBe(1);
  await expect(page.getByRole('columnheader', { name: 'Zonnestroom (kW)' })).toBeVisible();
});

test('the print button prints', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => void (document.title = 'printed');
  });
  await result(page);
  await page.getByRole('button', { name: 'Afdrukken of opslaan als pdf' }).click();
  await expect(page).toHaveTitle('printed');
});

test('without a print function there is no print button', async ({ page }) => {
  await page.addInitScript(() => {
    (window as { print?: unknown }).print = undefined;
  });
  await result(page);
  await expect(page.getByRole('button', { name: /Afdrukken/ })).toHaveCount(0);
});

test('dark mode prints dark text on white', async ({ page }) => {
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  await page.goto('/open');
  const css = (sel: string, prop: string) => page.locator(sel).first().evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), prop);
  expect(await css('html', 'background-color')).toBe('rgb(255, 255, 255)');
  expect(await css('main p', 'color')).toBe('rgb(26, 26, 26)');
  expect(await css('main a', 'color')).toBe('rgb(11, 79, 138)');
});

for (const path of ['/open', '/contract', '/privacy'])
  test(`${path}: no table is cut off on paper`, async ({ page }) => {
    await page.setViewportSize(A4);
    await page.emulateMedia({ media: 'print' });
    await page.goto(path);
    const cut = await page.evaluate(() => [...document.querySelectorAll('[role=region]')].filter((r) => getComputedStyle(r).overflowX !== 'visible').length);
    expect(cut).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(A4.width);
  });

test('before a calculation, print shows the form', async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByLabel('Stroom van het net, normaal tarief')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

const CHANGED = /je hebt iets veranderd na dit advies/;

test('changed a number after the advice: the page and the paper say the advice is older, until it is undone or recalculated', async ({ page }) => {
  await result(page);
  const note = page.getByText(CHANGED);
  const exported = page.getByLabel('Teruggeleverd');
  await expect(note).toHaveCount(0);
  await exported.fill('300');
  await expect(note).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(note).toBeVisible();
  expect((await note.boundingBox())!.y).toBeLessThan((await verdict(page).boundingBox())!.y);
  await page.emulateMedia({ media: 'screen' });
  await exported.fill('3200');
  await expect(note).toHaveCount(0);

  await exported.fill('300');
  await page.getByRole('button', { name: 'Bereken', exact: true }).click();
  await expectResult(page);
  await expect(note).toHaveCount(0);
});

test('changed an assumption or the way of filling in after the advice: the paper says so', async ({ page }) => {
  await result(page);
  const note = page.getByText(CHANGED);
  await page.getByText('Alle aannames bekijken en aanpassen').click();
  const field = page.getByLabel('Rendement van de batterij', { exact: true });
  await field.fill('90');
  await page.emulateMedia({ media: 'print' });
  await expect(note).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await field.fill('');
  await expect(note).toHaveCount(0);
  await page.getByLabel('Bestand van mijn slimme meter').check();
  await expect(note).toBeVisible();
});
