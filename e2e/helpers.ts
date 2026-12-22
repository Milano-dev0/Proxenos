// SPDX-License-Identifier: AGPL-3.0-or-later
import AxeBuilder from '@axe-core/playwright';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

/** The policy in the HTML we send, per directive. Asked as a browser does: Cloudflare sends the 404 page only then. Not read from the DOM: a virus scanner or filter on the computer may change it there. */
export async function sentPolicy(request: APIRequestContext, path: string): Promise<string[]> {
  const html = await (await request.get(path, { headers: { 'Sec-Fetch-Mode': 'navigate' } })).text();
  return /http-equiv="content-security-policy" content="([^"]+)"/.exec(html)![1].split(';').map((d) => d.trim()).filter(Boolean);
}

/** Every page without scripts. */
export const TEXT_PAGES = ['/', '/contract', '/open', '/privacy', '/disclaimer', '/contact', '/toegankelijkheid'];

/** Open /bereken and wait until React has hydrated the island: typing earlier is reset by hydration. */
export async function open(page: Page) {
  await page.goto('/bereken');
  await page.locator('[data-ready]').waitFor();
}

/** The reference household: 1,600 / 1,100 / 3,200 kWh, 4,5 kWp, south, everything else default. */
export async function fillReference(page: Page) {
  await page.getByLabel('Stroom van het net, normaal tarief').fill('1600');
  await page.getByLabel('Stroom van het net, daltarief').fill('1100');
  await page.getByLabel('Teruggeleverd').fill('3200');
  await page.getByLabel('Vermogen van je panelen').fill('4,5');
}

export const verdict = (page: Page) => page.locator('[aria-live="polite"]');

export async function expectResult(page: Page) {
  await expect(verdict(page)).toHaveText(/Advies|te klein/, { timeout: 15_000 });
}

export async function seriousViolations(page: Page, rules?: string[]) {
  const builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
  if (rules) builder.withRules(rules);
  const { violations } = await builder.analyze();
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`);
}
