// SPDX-License-Identifier: AGPL-3.0-or-later
// Only against the live site (SITE_URL): Cloudflare adds the headers of public/_headers, the local server doesn't.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

test.skip(!process.env.SITE_URL, 'the local server sends no security headers');

const block = readFileSync('public/_headers', 'utf8').split(/\r?\n(?=\S)/).find((b) => b.startsWith('/*'))!;
const HEADERS = [...block.matchAll(/^\s+([\w-]+): (.+?)\r?$/gm)].map((m) => [m[1].toLowerCase(), m[2]] as const);

test('the live site sends every security header, on every kind of answer', async ({ page, request }) => {
  expect(HEADERS.length).toBeGreaterThan(4);
  await page.goto('/bereken');
  const script = await page.locator('astro-island').first().getAttribute('component-url');
  for (const path of ['/', '/bereken/', '/bestaat-niet', '/data/prices-p0.json', script!]) {
    const sent = (await request.get(path, { headers: { 'Sec-Fetch-Mode': 'navigate' } })).headers();
    for (const [name, value] of HEADERS) expect(sent[name], `${path}: ${name}`).toBe(value);
    expect(sent['set-cookie'], path).toBeUndefined();
  }
});
