// SPDX-License-Identifier: AGPL-3.0-or-later
// The promise on /open: what you type, your meter file and the result never leave the device.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { expect, test, type Route } from '@playwright/test';
import { makeCsv } from '../tests/csv/make';
import { expectResult, open } from './helpers';

const NAME = 'geheim-van-de-meter.csv';
const TYPED = ['1637', '1129', '3217', '4,56'];
const file = makeCsv({ from: '2025-12-01', days: 365, stepMin: 15, imp: () => 0.1237, exp: () => 0.0571 });

/**
 * Answers with the built files. Some filters (Kaspersky Safe Kids, for one) add their own scripts and requests to pages
 * on their way to the browser; this test is about what our files do.
 */
function fromDist(route: Route) {
  let path = `dist${new URL(route.request().url()).pathname}`;
  if (existsSync(path) && statSync(path).isDirectory()) path += '/index.html';
  if (!existsSync(path)) return route.fulfill({ status: 404 });
  const types: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
  return route.fulfill({ body: readFileSync(path), contentType: types[path.split('.').pop()!] });
}

test('a whole visit sends none of your numbers, sets no cookies and contacts nobody else', async ({ page, context, baseURL }) => {
  const problems: string[] = [];
  const sent: { url: string; method: string; text: string }[] = [];
  // on the context: also the requests of a second page and of the worker that calculates
  context.on('request', (r) => sent.push({ url: r.url(), method: r.method(), text: `${r.url()} ${r.postData() ?? ''} ${JSON.stringify(r.headers())}` }));
  context.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('websocket', (s) => problems.push(`websocket: ${s.url()}`));
  await context.route('**/*', fromDist);
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`));
    Object.defineProperty(navigator, 'clipboard', { value: undefined }); // the link then appears on the page
  });

  await page.goto('/');
  await page.goto('/open');
  await open(page);
  const labels = ['Stroom van het net, normaal tarief', 'Stroom van het net, daltarief', 'Teruggeleverd', 'Vermogen van je panelen'];
  for (const [i, label] of labels.entries()) await page.getByLabel(label).fill(TYPED[i]);
  await page.getByRole('button', { name: 'Bereken', exact: true }).click();
  await expectResult(page);

  await page.getByRole('button', { name: 'Bewaar mijn invoer op dit apparaat' }).click();
  await page.getByRole('button', { name: 'Kopieer link met mijn invoer' }).click();
  const link = await page.getByLabel('Link met je invoer').inputValue();
  for (const typed of TYPED) expect(decodeURIComponent(link)).toContain(typed); // so the check below looks for the right thing

  await page.getByLabel('Bestand van mijn slimme meter').check();
  await page.getByLabel('Bestand van je slimme meter').setInputFiles({ name: NAME, mimeType: 'text/csv', buffer: Buffer.from(file) });
  await expect(page.locator('#csvFile-status')).toContainText('Gelezen');
  await page.getByRole('button', { name: 'Bereken', exact: true }).click();
  await expect(page.getByText('Berekend met de gegevens uit je eigen bestand.')).toBeVisible({ timeout: 15_000 });

  const second = await context.newPage();
  await second.goto(link);
  await second.locator('[data-ready]').waitFor();
  await expect(second.getByLabel(labels[0])).toHaveValue(TYPED[0]);

  // the calculation did ask for its data, so the requests around it are in the list
  expect(sent.some((r) => r.url.includes('/data/'))).toBe(true);
  const origin = new URL(baseURL!).origin;
  const odd = sent.filter((r) => {
    const url = new URL(r.url);
    return url.origin !== origin || r.method !== 'GET' || url.search !== '';
  });
  expect(odd.map((r) => `${r.method} ${r.url}`)).toEqual([]);
  // a # is never sent, although a browser lists it with the request
  const secrets = [...TYPED, encodeURIComponent('4,56'), '4.56', '0.1237', NAME, 'importNormal'];
  expect(sent.map((r) => r.text.replace(/#\S*/, '')).filter((t) => secrets.some((s) => t.includes(s)))).toEqual([]);

  expect(problems).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [Object.keys(localStorage), sessionStorage.length])).toEqual([['proxenos-invoer'], 0]);
});
