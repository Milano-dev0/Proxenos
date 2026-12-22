// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test, type Page } from '@playwright/test';
import { makeCsv } from '../tests/csv/make';
import { expectResult, fillReference, open, seriousViolations, verdict } from './helpers';

/** A household with panels: evening use, export around noon. */
const HOUR = 3_600_000;
const hour = (t: number) => (Math.floor(t / HOUR) + 1) % 24;
const imp = (_: number, t: number) => (hour(t) >= 17 && hour(t) < 23 ? 0.25 : 0.04);
const exp = (_: number, t: number) => (hour(t) >= 11 && hour(t) < 16 ? 0.4 : 0);
const quarters = makeCsv({ from: '2025-12-01', days: 365, stepMin: 15, imp, exp });
const days = makeCsv({ from: '2025-12-01', days: 365, stepMin: 1440, imp: () => 8, exp: () => 7 });
const unknown = quarters.replace(/^.*\n/, 'moment,a,b,c,d\n');
const GAS = 'time,Total gas used\n2026-01-01 00:00,1\n2026-01-01 00:15,2\n';

const file = (content: string, name = 'meter.csv') => ({ name, mimeType: 'text/csv', buffer: Buffer.from(content) });
const status = (page: Page) => page.locator('#csvFile-status');
const calculate = (page: Page) => page.getByRole('button', { name: 'Bereken', exact: true }).click();

async function openUpload(page: Page) {
  await open(page);
  await page.getByLabel('Bestand van mijn slimme meter').check();
}
async function choose(page: Page, content: string, name?: string) {
  await page.getByLabel('Bestand van je slimme meter').setInputFiles(file(content, name));
}

test('a P1 file gives an answer; nothing about it leaves the device', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`));
  });
  await openUpload(page);
  const requests: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    const plain = r.method() === 'GET' && u.origin === new URL(page.url()).origin && !u.search && r.postData() === null;
    requests.push(`${plain ? 'plain' : 'SUSPICIOUS'} ${r.method()} ${r.url()}`);
  });

  await choose(page, quarters);
  await expect(status(page)).toContainText('Gelezen: 1 december 2025 tot en met 30 november 2026');
  await page.getByLabel('Vermogen van je panelen').fill('4,5');
  await calculate(page);
  await expectResult(page);
  await expect(page.getByText('Berekend met de gegevens uit je eigen bestand.')).toBeVisible();
  // the file button itself must not say that no file was chosen
  expect(await page.locator('#csvFile').evaluate((el: HTMLInputElement) => el.files?.[0]?.name)).toBe('meter.csv');

  expect(requests.length).toBeGreaterThan(0); // the reader and the price data did load
  expect(requests.filter((r) => r.startsWith('SUSPICIOUS'))).toEqual([]);
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
});

test('a file with one reading per day says it is less accurate', async ({ page }) => {
  await openUpload(page);
  await choose(page, days);
  await page.getByLabel('Vermogen van je panelen').fill('4,5');
  await calculate(page);
  await expectResult(page);
  await expect(page.getByText(/minder nauwkeurig dan met een bestand per kwartier/)).toBeVisible();
});

test('an unknown layout: choose the columns with the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await openUpload(page);
  await choose(page, unknown);
  await expect(status(page)).toContainText('We kennen de indeling van dit bestand niet');
  for (const [label, key] of [['Van het net', 'a'], ['Van het net, tweede tarief', 'b'], ['Teruggeleverd', 'c'], ['Teruggeleverd, tweede tarief', 'd']]) {
    const select = page.getByLabel(label, { exact: true });
    await select.focus();
    await page.keyboard.press(key); // typing jumps to the option that starts with it
    await expect(select).not.toHaveValue('');
  }
  await page.getByRole('button', { name: 'Deze kolommen gebruiken' }).focus();
  await page.keyboard.press('Enter');
  await expect(status(page)).toContainText('Gelezen: 1 december 2025');
  await expect(status(page)).toBeFocused(); // the button is gone
});

test('pasting the text works too', async ({ page }) => {
  await openUpload(page);
  await page.getByText('Of plak de inhoud van je bestand').click();
  await page.getByLabel('Inhoud van het bestand').fill(days);
  await page.getByRole('button', { name: 'Gebruik deze tekst' }).click();
  await expect(status(page)).toContainText('Gelezen: 30 november 2025');
});

test('dropping a file on the box works too', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no drag and drop on a phone');
  await openUpload(page);
  const data = await page.evaluateHandle((text) => {
    const d = new DataTransfer();
    d.items.add(new File([text], 'gesleept.csv', { type: 'text/csv' }));
    return d;
  }, days);
  await page.locator('label[for="csvFile"]').dispatchEvent('drop', { dataTransfer: data });
  await expect(status(page)).toContainText('Gelezen: 30 november 2025');
  await expect(page.getByText('Bestand: gesleept.csv')).toBeVisible();
});

test('the calculation uses what is on screen: a newer file, a refused file, or the bill again', async ({ page }) => {
  await open(page);
  await fillReference(page);
  await calculate(page);
  await expectResult(page);
  const withBill = await page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Dynamisch contract' }) }).textContent();

  await page.getByLabel('Bestand van mijn slimme meter').check();
  await choose(page, days);
  await expect(status(page)).toContainText('Van het net: 2.920 kWh');
  await choose(page, quarters);
  await expect(status(page)).toContainText('Van het net: 3.241 kWh');
  await calculate(page);
  await expect(page.getByText('Berekend met de gegevens uit je eigen bestand.')).toBeVisible();
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Dynamisch contract' }) });
  await expect(card).not.toHaveText(withBill!);

  await choose(page, GAS); // the earlier file must not be used any more
  await expect(status(page)).toContainText('gas of water');
  await calculate(page);
  await expect(page.getByRole('link', { name: /Kies eerst het bestand/ })).toBeVisible();
  await expect(page.getByLabel('Bestand van je slimme meter')).toBeFocused();
  await choose(page, quarters); // a good file takes the complaint away
  await expect(status(page)).toContainText('Gelezen');
  await expect(page.getByText(/Kies eerst het bestand/)).toHaveCount(0);

  await page.getByLabel('Mijn jaarafrekening').check();
  await calculate(page);
  await expect(card).toHaveText(withBill!);
  await expect(page.getByText(/eigen bestand/)).toHaveCount(0);
  await expect(verdict(page)).toHaveText(/Advies|te klein/);
});

for (const [name, content, text] of [
  ['read', days, 'Gelezen'],
  ['asking for columns', unknown, 'We kennen de indeling'],
  ['refused', GAS, 'gas of water'],
] as const) {
  test(`a file that is ${name}: accessible and no sideways scrolling at 320 px @a11y`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openUpload(page);
    await choose(page, content, 'P1e_export_van_mijn_slimme_meter_2025-12-01_2026-11-30_kwartier.csv');
    await expect(status(page)).toContainText(text);
    expect(await seriousViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test('reading a year of quarter-hours takes under 2 s on a 4x slower CPU', async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== 'chromium' || isMobile, 'CPU throttling needs Chromium DevTools; one run is enough');
  await openUpload(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => {
    const w = window as Window & { t0?: number; t1?: number };
    document.getElementById('csvFile')!.addEventListener('change', () => (w.t0 = performance.now()), { capture: true });
    new MutationObserver(() => {
      if (document.getElementById('csvFile-status')!.textContent!.startsWith('Gelezen')) w.t1 ??= performance.now();
    }).observe(document.getElementById('csvFile-status')!, { childList: true, subtree: true, characterData: true });
  });
  await choose(page, quarters);
  await page.waitForFunction(() => (window as Window & { t1?: number }).t1 !== undefined, null, { timeout: 15_000 });
  const ms = await page.evaluate(() => Math.round((window as Window & { t0?: number; t1?: number }).t1! - (window as Window & { t0?: number }).t0!));
  test.info().annotations.push({ type: 'reading 35,040 rows', description: `${ms} ms` });
  console.log(`reading 35,040 rows: ${ms} ms`);
  expect(ms).toBeLessThan(2000);
});
