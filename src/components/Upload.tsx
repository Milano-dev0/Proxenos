// SPDX-License-Identifier: AGPL-3.0-or-later
// Choose, drop or paste a smart-meter export. The file is read on the device; nothing is sent.
// All texts are concept (B1) — laten controleren.
import { useRef, useState } from 'react';
import { applyColumns, PROBLEM_TEXT, readFile, readText, usageText, type Upload as MeterFile } from '../app/upload';
import { ColumnMap } from './ColumnMap';

const KWH_METER =
  'Dit lijkt een bestand van een kWh-meter. Die meet één apparaat of je panelen. ' +
  'Voor deze berekening heb je het bestand van je P1-meter nodig.';
const UNKNOWN = 'We kennen de indeling van dit bestand niet. Kies hieronder wat er in elke kolom staat.';

function statusText(u: MeterFile | null): string {
  if (!u) return '';
  if (u.state === 'ok') return usageText(u.usage);
  if (u.state === 'error') return PROBLEM_TEXT[u.problem];
  if (u.warning === 'kwh-meter') return KWH_METER;
  return u.warning ? PROBLEM_TEXT[u.warning] : UNKNOWN;
}

export function Upload({ upload, error, onUpload }: { upload: MeterFile | null; error?: string; onUpload: (u: MeterFile | null) => void }) {
  const latest = useRef(0);
  const status = useRef<HTMLParagraphElement>(null);
  const pasted = useRef<HTMLTextAreaElement>(null);
  const [reading, setReading] = useState<'busy' | 'failed' | null>(null);

  const start = async (work: Promise<MeterFile>) => {
    const id = ++latest.current;
    onUpload(null); // a calculation started meanwhile must not use the previous file
    setReading('busy');
    try {
      const u = await work;
      if (id !== latest.current) return;
      setReading(null);
      onUpload(u);
    } catch {
      if (id === latest.current) setReading('failed');
    }
  };

  const problem = !!error || upload?.state === 'error' || reading === 'failed';
  const text =
    reading === 'busy' ? 'Bezig met lezen…'
    : reading === 'failed' ? 'Het bestand kon niet worden gelezen. Controleer je internetverbinding en probeer het opnieuw.'
    : statusText(upload);
  return (
    <div>
      <p className="mt-1">Kies het CSV-bestand met een heel jaar aan meterstanden. Je bestand blijft op je eigen apparaat. We versturen het niet.</p>
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2">Hoe kom ik aan dit bestand?</summary>
        <p className="mt-1">
          Heb je een HomeWizard P1-meter? Open de app. Ga naar Instellingen, Grafieken en kies je stroomgrafiek. Kies
          Grafiekgegevens exporteren. Neem een heel jaar, per 15 minuten. Hiervoor heb je Energy+ nodig.
        </p>
        <p className="mt-2">Heb je een andere meter? Dan werkt een CSV-bestand met de tijd, je verbruik en je teruglevering ook.</p>
      </details>

      <div
        className="mt-4 rounded border-2 border-dashed border-current p-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file) void start(readFile(file));
        }}
      >
        <label htmlFor="csvFile" className="block font-semibold">
          Bestand van je slimme meter
        </label>
        <p id="csvFile-hint" className="text-muted">
          Een CSV-bestand, bijvoorbeeld uit de HomeWizard-app. Kies het hier<span className="hidden [@media(hover:hover)]:inline"> of sleep het hierheen</span>.
        </p>
        <input
          id="csvFile"
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          onClick={(e) => {
            e.currentTarget.value = ''; // so choosing the same file again counts as a change
          }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void start(readFile(file));
          }}
          aria-describedby={error ? 'csvFile-hint csvFile-error csvFile-status' : 'csvFile-hint csvFile-status'}
          aria-invalid={problem || undefined}
          className="mt-2 min-h-11 w-full max-w-full file:mr-3 file:min-h-11 file:rounded file:border-2 file:border-current file:bg-page file:px-4 file:py-2 file:font-semibold file:text-ink"
        />
        {error && (
          <p id="csvFile-error" className="mt-1 font-semibold text-error">
            {error}
          </p>
        )}
        {upload && <p className="mt-2 wrap-anywhere">Bestand: {upload.name}</p>}
        <p id="csvFile-status" role="status" ref={status} tabIndex={-1} className={`mt-2 font-semibold ${problem && !error ? 'text-error' : ''}`}>
          {text}
        </p>
      </div>

      {upload?.state === 'map' && (
        <ColumnMap
          key={`${upload.name}-${latest.current}`}
          upload={upload}
          onApply={(columns) => {
            void start(applyColumns(upload, columns)).then(() => status.current?.focus()); // the button may be gone
          }}
        />
      )}

      <details className="mt-4">
        <summary className="min-h-11 cursor-pointer py-2">Of plak de inhoud van je bestand</summary>
        <label htmlFor="csvText" className="block font-semibold">
          Inhoud van het bestand
        </label>
        <textarea id="csvText" ref={pasted} rows={6} spellCheck={false} autoComplete="off" className="mt-1 w-full rounded border-2 border-current bg-page px-3 py-2 font-mono" />
        <button
          type="button"
          onClick={() => void start(readText(pasted.current?.value ?? '', 'geplakte tekst'))}
          className="mt-2 min-h-11 rounded border-2 border-current px-5 py-3 font-semibold"
        >
          Gebruik deze tekst
        </button>
      </details>
    </div>
  );
}
