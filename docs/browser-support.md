# Browsers: wat werkt en wat is getest

Concept – laten controleren. Laatst getest: 22 december 2026.

## Uitslag

| Browser | Vanaf | Hoe getest |
|---|---|---|
| Safari op Mac, en elke browser op iPhone en iPad | 13 (iOS 13) | Met de hand gestart, met de motor van Safari (WebKit) op Windows: 13.0, 14.1, 15.0, 15.4 en 16.4. De nieuwste WebKit test automatisch mee bij elke wijziging. |
| Chrome en Edge | 102 | Met de hand gestart: Chromium 102. De nieuwste Chromium test automatisch mee. Edge zelf is niet getest. |
| Firefox | 86 | Met de hand gestart: Firefox 86. De nieuwste Firefox test automatisch mee. |
| Samsung Internet | – | Nog niet getest. |
| iOS 12 | – | Niet getest: er is geen testversie van. De code is er wel geschikt voor gemaakt. |

**Chrome 102** is alleen getest voordat het afdrukken erbij kwam. Daarna blokkeerde Windows deze oude versie.

Bij elke oude versie is gecontroleerd: de opmaak klopt, de rekentool start, er komt een uitkomst, de grafiek verschijnt en een bestand van een slimme meter wordt gelezen.

**Let op:** dit zijn testversies op een Windows-pc, geen echte telefoons. Zo test je op een echt apparaat: [device-test.md](device-test.md).

**Nog uitzoeken: Safari 15.0.** Deze testversie liep in ongeveer 1 op de 4 keer vast bij het tekenen van de grafiek. Zonder grafiek gebeurde het niet, en in 13.0, 14.1, 15.4 en 16.4 ook niet. We weten niet of een echte iPhone met iOS 15.0 dit ook doet.

## Goed om te weten

- **Voor Safari 15** rekent de pagina zelf, in plaats van op de achtergrond. De pagina kan dan even stilstaan.
- **Laadt de grafiek niet?** Dan staat de tabel met dezelfde cijfers open. Dat geldt ook bij hoog contrast in Windows.
- **Start de rekentool niet?** Na 8 seconden vertelt de pagina wat je kunt doen.
- **Geen JavaScript?** Alle pagina's werken, behalve de rekentool. Die legt dat uit.

## For developers

- One build for every browser. `astro.config.mjs` sets the syntax target (`safari12`); Astro itself would use `esnext`.
- Tailwind is imported without cascade layers, because Safari before 15.4 skips everything inside `@layer`.
- No `gap` in flex rows: Safari before 14.1 ignores it. Use margins.
- `npm run check:budget` fails on built files with syntax Safari 13 can't read (`scripts/lib/old-browsers.ts`). It knows syntax, not every missing function: `Blob.text()` slipped through once.
- Old engines come from old Playwright versions: 1.0.2 (`playwright-webkit`, WebKit 13.0), 1.9.2 (WebKit 14.1, Firefox 86), 1.15.2 (15.0), 1.22.2 (15.4, Chromium 102), 1.30.0 (16.4). Install them outside this project with `PLAYWRIGHT_DOWNLOAD_HOST=https://cdn.playwright.dev`. They don't run in CI.
