// SPDX-License-Identifier: AGPL-3.0-or-later
// A smart-meter file for the calculator. Everything happens on the device; the CSV reader loads on first use.
// All texts are concept (B1) — laten controleren.
import type { Upload } from '../csv/read';
import type { Columns } from '../csv/table';
import type { Problem, Usage } from '../csv/usage';

export type { Upload } from '../csv/read';
export type { Columns } from '../csv/table';
export type { Usage } from '../csv/usage';

const MAX_BYTES = 20 * 1024 * 1024;

export async function readText(text: string, name: string): Promise<Upload> {
  return (await import('../csv/read')).read(name, text);
}

export async function readFile(file: File): Promise<Upload> {
  if (file.size > MAX_BYTES) return { state: 'error', name: file.name, problem: 'too-big' };
  const text = await (file.text ? file.text() : new Response(file).text()); // Safari 13 has no file.text()
  if (text.startsWith('PK\u0003\u0004')) return { state: 'error', name: file.name, problem: 'excel' }; // .xlsx is a ZIP file
  return readText(text, file.name);
}

export async function applyColumns(u: Extract<Upload, { state: 'map' }>, columns: Columns): Promise<Upload> {
  return (await import('../csv/read')).readColumns(u.name, u.table, columns);
}

export const PROBLEM_TEXT: Record<Problem, string> = {
  empty: 'We vinden geen meterstanden in dit bestand. Kies het CSV-bestand uit de app van je slimme meter.',
  excel: 'Dit is een Excel-bestand. Open het in Excel, kies Opslaan als en dan CSV. Kies daarna dat bestand.',
  'too-big': 'Dit bestand is te groot (meer dan 20 MB). Kies een bestand met één stand per kwartier.',
  'gas-water': 'Dit bestand gaat over gas of water. Exporteer de grafiek van je stroom.',
  'no-time': 'We vinden geen datum en tijd. Kies de kolom met de tijd.',
  'no-numbers': 'We vinden geen getallen in de gekozen kolommen. Kies andere kolommen.',
  'same-column': 'Je hebt een kolom twee keer gekozen. Kies elke kolom maar één keer.',
  'double-times':
    'Veel regels in dit bestand hebben dezelfde tijd. Kies een andere kolom voor de tijd, of een bestand met één regel per tijdstip.',
  'too-coarse': 'In dit bestand staat minder dan één stand per dag. Kies een export per 15 minuten of per dag.',
  'too-short':
    'In dit bestand staat minder dan een jaar. We hebben een heel jaar nodig, omdat zomer en winter erg verschillen. ' +
    'Vul anders je jaarafrekening in.',
  gaps: 'In dit bestand missen meer dan 30 dagen. Daarmee kunnen we niet goed rekenen. Vul anders je jaarafrekening in.',
  implausible: 'De getallen kloppen niet met een huishouden. Controleer of je de goede kolommen hebt gekozen.',
};

const kwh = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const date = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The period and the totals, so the user can compare them with the bill before calculating. */
export function usageText({ from, to, importKwh, exportKwh, gapDays }: Usage): string {
  const text =
    `Gelezen: ${date(from)} tot en met ${date(to)}. Van het net: ${kwh.format(importKwh)} kWh. Teruggeleverd: ${kwh.format(exportKwh)} kWh.` +
    ' Klopt dit niet? Kies dan een ander bestand of vul je jaarafrekening in.';
  if (!gapDays) return text;
  return `${text} ${gapDays === 1 ? 'Er miste 1 dag.' : `Er misten ${gapDays} dagen.`} Die hebben we geschat.`;
}
