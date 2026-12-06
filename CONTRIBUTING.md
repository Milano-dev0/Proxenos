# Bijdragen aan Proxenos

*English version below.*

Fijn dat je wilt helpen. Proxenos rekent uit wat zonnepaneelbezitters kunnen doen na het einde van de salderingsregeling. Elke rekenfout telt, dus meldingen zijn net zo welkom als code.

## Een rekenfout melden

Open een [issue](https://github.com/Milano-dev0/Proxenos/issues) en vermeld:

1. je invoer (zonder persoonsgegevens; ronde getallen zijn prima);
2. welk bedrag Proxenos gaf en welk bedrag je verwachtte;
3. hoe je op jouw bedrag komt, met een bron als het om een tarief of regel gaat.

## Een pull request indienen

1. Fork de repository en maak een branch.
2. Draai `npm ci`, dan `npm run typecheck`, `npm run lint` en `npm test`.
3. Wijzig je de rekenkern (`src/engine/`)? Schrijf eerst een test die faalt.
4. Open een pull request en beschrijf wat je veranderde en waarom.

## DCO: onderteken elke commit

Elke commit moet een *Developer Certificate of Origin*-regel hebben. Daarmee verklaar je dat je het recht hebt om je bijdrage onder de licentie van dit project te delen ([developercertificate.org](https://developercertificate.org/)). Gebruik:

```bash
git commit -s -m "fix: …"
```

Dat voegt `Signed-off-by: Jouw Naam <jouw@email>` toe. De CI controleert dit bij elke pull request. Er is **geen** aparte bijdragersovereenkomst (CLA).

---

# Contributing to Proxenos

Thanks for helping. Proxenos calculates what Dutch solar owners can do after net metering ends. Every calculation error matters, so reports are as welcome as code.

## Reporting a calculation error

Open an [issue](https://github.com/Milano-dev0/Proxenos/issues) with:

1. your inputs (no personal data; round numbers are fine);
2. the amount Proxenos gave and the amount you expected;
3. how you got your amount, with a source for any tariff or rule.

## Submitting a pull request

1. Fork the repository and create a branch.
2. Run `npm ci`, then `npm run typecheck`, `npm run lint` and `npm test`.
3. Changing the calculation engine (`src/engine/`)? Write a failing test first.
4. Open a pull request describing what you changed and why.

## DCO: sign off every commit

Every commit needs a Developer Certificate of Origin line, certifying that you have the right to submit your contribution under this project's licence ([developercertificate.org](https://developercertificate.org/)). Use:

```bash
git commit -s -m "fix: …"
```

This adds `Signed-off-by: Your Name <your@email>`. CI checks this on every pull request. There is **no** separate contributor licence agreement (CLA).
