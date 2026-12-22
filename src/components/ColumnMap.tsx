// SPDX-License-Identifier: AGPL-3.0-or-later
// Which column is what, for a file whose layout we don't know. All texts are concept (B1) — laten controleren.
import { useState } from 'react';
import type { Columns, Upload } from '../app/upload';
import { Select } from './Select';

const some = (...columns: string[]) => columns.filter((c) => c !== '').map(Number);
const pick = (n: number | undefined) => (n === undefined || n < 0 ? '' : String(n));

export function ColumnMap({ upload: { table, columns }, onApply }: { upload: Extract<Upload, { state: 'map' }>; onApply: (c: Columns) => void }) {
  const [time, setTime] = useState(pick(columns.time));
  const [imp, setImp] = useState(pick(columns.imp[0]));
  const [imp2, setImp2] = useState(pick(columns.imp[1]));
  const [exp, setExp] = useState(pick(columns.exp[0]));
  const [exp2, setExp2] = useState(pick(columns.exp[1]));
  const named = table.header.map((h, i): [string, string] => {
    const example = table.rows[0][i]?.trim();
    return [String(i), example ? `${h} (bijvoorbeeld ${example})` : h];
  });
  const required: [string, string][] = [['', 'Kies een kolom'], ...named];
  const optional: [string, string][] = [['', 'Geen'], ...named];
  return (
    <div className="mt-4">
      <Select id="col-time" label="Tijd" value={time} options={required} onChange={setTime} />
      <Select id="col-imp" label="Van het net" value={imp} options={required} onChange={setImp} />
      <Select id="col-imp2" label="Van het net, tweede tarief" value={imp2} options={optional} onChange={setImp2} />
      <Select id="col-exp" label="Teruggeleverd" value={exp} options={optional} onChange={setExp} />
      <Select id="col-exp2" label="Teruggeleverd, tweede tarief" value={exp2} options={optional} onChange={setExp2} />
      <button
        type="button"
        onClick={() => onApply({ time: time === '' ? -1 : Number(time), imp: some(imp, imp2), exp: some(exp, exp2) })}
        className="mt-4 min-h-11 rounded border-2 border-current px-5 py-3 font-semibold"
      >
        Deze kolommen gebruiken
      </button>
    </div>
  );
}
