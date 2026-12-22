// SPDX-License-Identifier: AGPL-3.0-or-later
// The WCAG 2.2 checks axe doesn't do, on every page and on the calculator with everything open. See docs/a11y-audit.md.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { expectResult, fillReference, open, TEXT_PAGES } from './helpers';

test.use({ bypassCSP: true }); // the tests add styles of their own, like a visitor's browser extension would

const states: Record<string, (page: Page) => Promise<void>> = {
  ...Object.fromEntries([...TEXT_PAGES, '/bestaat-niet'].map((path) => [path, async (page: Page) => void (await page.goto(path))])),
  '/bereken with a result': async (page) => {
    await open(page);
    await fillReference(page);
    await page.getByRole('button', { name: 'Bereken' }).click();
    await expectResult(page);
    await page.locator('.uplot canvas').waitFor();
    await page.locator('details').evaluateAll((all) => all.forEach((d) => ((d as HTMLDetailsElement).open = true)));
  },
  '/bereken with the upload': async (page) => {
    await open(page);
    await page.locator('input[type=radio]').last().check();
    await page.locator('details').evaluateAll((all) => all.forEach((d) => ((d as HTMLDetailsElement).open = true)));
  },
};

const SAME = 'the same HTML and colours in every browser';
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** Text that its own box cuts off. A region that scrolls on purpose has a tabindex. */
const cutOff = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((e) => !e.closest('[tabindex="0"], svg, canvas, .uplot') && getComputedStyle(e).overflow !== 'visible' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(e.tagName))
      .filter((e) => e.clientWidth > 1 && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1))
      .map((e) => e.outerHTML.slice(0, 80)),
  );

for (const [name, go] of Object.entries(states)) {
  test.describe(`${name} @a11y`, () => {
    test('headings start at 1 and never skip a level (1.3.1)', async ({ page }) => {
      test.skip(test.info().project.name !== 'chromium', SAME);
      await go(page);
      const levels = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
      expect(levels.filter((l) => l === 1)).toHaveLength(1);
      expect(levels.filter((l, i) => l > (levels[i - 1] ?? 0) + 1)).toEqual([]);
    });

    test('text spacing, twice the text size and a 320 px screen lose nothing (1.4.4, 1.4.10, 1.4.12)', async ({ page }) => {
      await go(page);
      const spacing = await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
      expect(await sideways(page), 'text spacing').toBeLessThanOrEqual(0);
      expect(await cutOff(page), 'text spacing').toEqual([]);
      await spacing.evaluate((s) => (s as HTMLStyleElement).remove());
      // a wide font, so the outcome doesn't depend on which fonts the computer has
      const large = await page.addStyleTag({ content: 'html { font-size: 200% !important; font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
      // poll: the chart redraws a moment after its box changes
      await expect.poll(() => sideways(page), 'text at 200%').toBeLessThanOrEqual(0);
      await expect.poll(() => cutOff(page), 'text at 200%').toEqual([]);
      await large.evaluate((s) => (s as HTMLStyleElement).remove());
      await page.setViewportSize({ width: 320, height: 640 }); // also what happens when a phone is turned
      await expect.poll(() => sideways(page), '320 px').toBeLessThanOrEqual(0);
      await expect.poll(() => cutOff(page), '320 px').toEqual([]);
      await page.setViewportSize({ width: 640, height: 320 });
      await expect.poll(() => sideways(page), 'on its side').toBeLessThanOrEqual(0);
    });

    test('buttons, fields and links on their own are at least 44 by 44 px (2.5.5, 2.5.8)', async ({ page }) => {
      await go(page);
      const small = await page.locator('a, button, summary, select, input, textarea').evaluateAll((els) =>
        els.flatMap((el) => {
          const e = el as HTMLInputElement;
          // a link in a sentence is exempt; a checkbox or radio is as big as the label it belongs to
          const alone = [...(e.parentElement!.childNodes ?? [])].every((n) => n === e || !n.textContent!.trim());
          if (e.tagName === 'A' && !alone) return [];
          if (e.classList.contains('skip-link')) return [];
          const boxes = [e, ...(e.type === 'checkbox' || e.type === 'radio' ? [...(e.labels ?? [])] : [])].map((x) => x.getBoundingClientRect());
          if (!boxes[0].width) return [];
          const width = Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left));
          const height = Math.max(...boxes.map((b) => b.bottom)) - Math.min(...boxes.map((b) => b.top));
          return width < 43.5 || height < 43.5 ? [`${Math.round(width)}x${Math.round(height)} ${e.outerHTML.slice(0, 110)}`] : [];
        }),
      );
      expect(small).toEqual([]);
    });

    for (const colorScheme of ['light', 'dark'] as const) {
      test(`${colorScheme}: text has a contrast of 7:1 (1.4.6)`, async ({ page }) => {
        test.skip(test.info().project.name !== 'chromium', SAME);
        await page.emulateMedia({ colorScheme });
        await go(page);
        const { violations, incomplete } = await new AxeBuilder({ page }).withRules(['color-contrast', 'color-contrast-enhanced']).analyze();
        // incomplete: axe files text in exactly the colour of its background there, not under violations
        expect([...violations, ...incomplete].flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')}: ${n.any[0]?.message}`))).toEqual([]);
      });
    }

    test('the Tab key gets everywhere and out again, and every stop is visible (2.1.2, 2.4.7, 2.4.11)', async ({ page, browserName, isMobile }) => {
      test.skip(browserName === 'webkit' || isMobile, 'WebKit skips links on Tab; phones have no Tab key');
      await go(page);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const stops = new Set<string>();
      const bad: string[] = [];
      let first = '';
      let end = 'still going after 300 stops';
      for (let i = 0; i < 300; i++) {
        await page.keyboard.press('Tab');
        const stop = await page.evaluate(() => {
          const e = document.activeElement as HTMLElement;
          if (!e || e === document.body) return null;
          const s = getComputedStyle(e);
          const b = e.getBoundingClientRect();
          const top = document.elementFromPoint(b.left + b.width / 2, b.top + Math.min(b.height / 2, 20));
          const seen = b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
          const path: number[] = [];
          for (let n: Element | null = e; n?.parentElement; n = n.parentElement) path.push([...n.parentElement.children].indexOf(n));
          return { key: path.join('.'), html: e.outerHTML.slice(0, 90), outline: s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2, seen, free: !top || e.contains(top) || top.contains(e) || !!e.closest('label')?.contains(top) };
        });
        first ||= stop?.key ?? '';
        if (!stop || stops.has(stop.key)) {
          end = !stop || stop.key === first ? 'out' : `stuck at ${stop.html}`;
          break;
        }
        stops.add(stop.key);
        if (!stop.outline || !stop.seen || !stop.free) bad.push(`${JSON.stringify({ outline: stop.outline, seen: stop.seen, free: stop.free })} ${stop.html}`);
      }
      expect(end).toBe('out');
      expect(stops.size).toBeGreaterThan(5);
      expect(bad).toEqual([]);
    });
  });
}

test('long business details fit, and the email and phone links are 44 px high @a11y', async ({ page }) => {
  await page.goto('/contact');
  // the same markup holds "(nog in te vullen)" until the real details are filled in
  await page.locator('dl dd').evaluateAll((all) =>
    all.forEach((dd) => ((dd.firstElementChild ?? dd).textContent = 'klantenservice-voorbeeld@eenheellangebedrijfsnaam.example')),
  );
  const links = page.locator('dl dd > *');
  expect(await links.count()).toBe(4); // email and phone, on the page and in the footer
  for (const link of await links.all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await sideways(page), '320 px').toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 393, height: 700 });
  await page.addStyleTag({ content: 'html { font-size: 200% !important; font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
  expect(await sideways(page), 'text at 200% on a phone').toBeLessThanOrEqual(0);
});

test('every page has its own title (2.4.2) @a11y', async ({ page }) => {
  const titles: string[] = [];
  for (const path of [...TEXT_PAGES, '/bereken', '/bestaat-niet']) {
    await page.goto(path);
    titles.push(await page.title());
  }
  expect(new Set(titles).size).toBe(titles.length);
});
