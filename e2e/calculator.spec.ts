// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test } from '@playwright/test';
import { expectResult, fillReference, open, seriousViolations, verdict } from './helpers';

const TITLES = ['Niets doen', 'Verbruik verschuiven', 'Dynamisch contract', 'Thuisbatterij', 'Een jaar wachten'];

test('the reference household gets an answer, five options and the price date, without CSP problems @smoke', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`));
  });
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  await expectResult(page);
  for (const t of TITLES) await expect(page.getByRole('heading', { name: t, exact: true })).toBeVisible();
  await expect(page.getByText(/prijsdata t\/m/)).toBeVisible();
  expect(problems).toEqual([]);
});

test('the result has no serious accessibility problems @a11y', async ({ page }) => {
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  await expectResult(page);
  expect(await seriousViolations(page)).toEqual([]);
});

test('the form works with the keyboard alone', async ({ page }) => {
  await open(page);
  for (const [label, value] of [
    ['Stroom van het net, normaal tarief', '1600'],
    ['Stroom van het net, daltarief', '1100'],
    ['Teruggeleverd', '3200'],
    ['Vermogen van je panelen', '4,5'],
  ]) {
    await page.getByLabel(label, { exact: true }).focus();
    await page.keyboard.type(value);
  }
  await page.getByRole('button', { name: 'Bereken' }).focus();
  await page.keyboard.press('Enter');
  await expectResult(page);
});

test('an empty form puts focus on the first field and says what to fill in', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  const first = page.getByLabel('Stroom van het net, normaal tarief', { exact: true });
  await expect(first).toBeFocused();
  const ids = (await first.getAttribute('aria-describedby'))!.split(' ');
  const texts = await Promise.all(ids.map((id) => page.locator(`[id="${id}"]`).textContent()));
  expect(texts.join(' ')).toContain('Vul');
});

test('without Web Workers the result still appears', async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as { Worker?: unknown }).Worker;
  });
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  await expectResult(page);
});

test('when the data does not load, "Opnieuw proberen" recovers', async ({ page }) => {
  await page.route('**/data/*.json', (r) => r.abort());
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  await expect(verdict(page)).toContainText('konden niet worden geladen', { timeout: 15_000 });
  const retry = page.getByRole('button', { name: 'Opnieuw proberen' });
  await expect(retry).toBeVisible();
  await page.unroute('**/data/*.json');
  await retry.click();
  await expectResult(page);
});

test('in forced-colours mode the table is open and there is no chart', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  await expectResult(page);
  await expect(page.getByRole('columnheader', { name: 'Zonnestroom (kW)' })).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('dark mode has enough contrast @a11y', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  await expectResult(page);
  expect(await seriousViolations(page, ['color-contrast'])).toEqual([]);
});

test('an own value for an assumption is used and named', async ({ page }) => {
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  await expectResult(page);
  await page.getByText('Alle aannames bekijken en aanpassen').click();
  await page.getByLabel('Rendement van de batterij', { exact: true }).fill('90');
  await page.getByRole('button', { name: 'Opnieuw berekenen' }).click();
  await expect(page.getByText(/Met jouw eigen waarde voor: rendement van de batterij/)).toBeVisible({ timeout: 15_000 });
});

test('when the chart script does not load, the advice, the form and the figures stay', async ({ page }) => {
  await page.route('**/DayChart*', (r) => r.abort());
  await open(page);
  await fillReference(page);
  await page.getByRole('button', { name: 'Bereken' }).click();
  await expect(page.getByRole('columnheader', { name: 'Zonnestroom (kW)' })).toBeVisible({ timeout: 15_000 });
  await expectResult(page);
  await expect(page.locator('form')).toHaveCount(1);
  await expect(page.locator('figure')).toHaveCount(0);
});

const HINT = 'Doet de rekentool niets?';

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`when the scripts do not load, the page says what to do (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.route('**/_astro/*.js', (r) => r.abort());
    await page.goto('/bereken');
    await expect(page.getByText(HINT)).toBeHidden(); // a slow phone gets time to load first
    await expect(page.getByText(HINT)).toBeVisible({ timeout: 12_000 });
  });
}

test('once the calculator works, the page does not say that it may not', async ({ page }) => {
  await open(page);
  await expect(page.getByText(HINT)).toHaveCount(0);
});
