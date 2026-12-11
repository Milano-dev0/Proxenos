// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test, type Page } from '@playwright/test';
import { fillReference, open } from './helpers';

const LIMIT_MS = 3000;
type Timed = Window & { t0?: number; t1?: number; busy?: boolean };

/** Timed inside the page: from the click to the live region going from "Bezig" to the verdict. */
async function timeClick(page: Page) {
  await page.evaluate(() => {
    const w = window as Timed;
    w.t0 = w.t1 = undefined;
    w.busy = false;
  });
  await page.getByRole('button', { name: 'Bereken' }).click();
  await page.waitForFunction(() => (window as Timed).t1 !== undefined, null, { timeout: 15_000 });
  return page.evaluate(() => Math.round((window as Timed).t1! - (window as Timed).t0!));
}

// CDP throttles the page's main thread, not a Web Worker; so the budget is also checked with the
// calculation forced onto the main thread (the fallback for browsers without workers).
for (const where of ['worker', 'main thread'] as const) {
  test(`a calculation in the ${where} takes under 3 s on a 4x slower CPU`, async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || isMobile, 'CPU throttling needs Chromium DevTools; one run is enough');
    if (where === 'main thread') {
      await page.addInitScript(() => {
        delete (window as { Worker?: unknown }).Worker;
      });
    }
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    await open(page);
    await fillReference(page);
    await page.evaluate(() => {
      const w = window as Timed;
      const live = document.querySelector('[aria-live="polite"]')!;
      document.querySelector('form button[type="submit"]')!.addEventListener('click', () => (w.t0 = performance.now()), { capture: true });
      new MutationObserver(() => {
        const text = live.textContent ?? '';
        if (text.startsWith('Bezig')) w.busy = true;
        else if (w.busy && /Advies|te klein/.test(text)) w.t1 = performance.now();
      }).observe(live, { childList: true, subtree: true, characterData: true });
    });

    test.info().annotations.push({ type: `${where}, first click incl. data download`, description: `${await timeClick(page)} ms` });
    // second click: the data is cached, so this is the calculation itself
    const ms = await timeClick(page);
    test.info().annotations.push({ type: `${where}, second click`, description: `${ms} ms` });
    expect(ms).toBeLessThan(LIMIT_MS);
  });
}
