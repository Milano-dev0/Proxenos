// SPDX-License-Identifier: AGPL-3.0-or-later
// The typical day as a table: the text alternative to the chart, and the chart itself in forced-colours mode.
const kw = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hourly = (q: number[]) => Array.from({ length: 24 }, (_, h) => (q[4 * h] + q[4 * h + 1] + q[4 * h + 2] + q[4 * h + 3]) / 4);

export function DayTable({ day }: { day: { load: number[]; pv: number[] } }) {
  const load = hourly(day.load);
  const pv = hourly(day.pv);
  return (
    <div role="region" aria-label="Tabel: een gemiddelde dag per uur" tabIndex={0} className="mt-2 overflow-x-auto">
      <table>
        <thead>
          <tr><th scope="col" className="pr-4 text-left">Uur</th><th scope="col" className="pr-4 text-left">Verbruik (kW)</th><th scope="col" className="text-left">Zonnestroom (kW)</th></tr>
        </thead>
        <tbody>
          {load.map((l, h) => (
            <tr key={h}><th scope="row" className="pr-4 text-left">{`${String(h).padStart(2, '0')}:00`}</th><td>{kw.format(l)}</td><td>{kw.format(pv[h])}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
