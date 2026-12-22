// SPDX-License-Identifier: AGPL-3.0-or-later
// The /bereken island: form, live verdict, result. The engine and data load on the first calculation only.
import { useEffect, useRef, useState } from 'react';
import { ITEMS, type AssumptionKey } from '../app/assumptions';
import { createCalculator, type CalcResult } from '../app/calc';
import { defaultForm, validate, type FieldErrors, type FormState } from '../app/form';
import { verdictText } from '../app/format';
import { fromText, load, toText } from '../app/keep';
import type { Upload } from '../app/upload';
import { Assumptions } from './Assumptions';
import { KeepInput } from './KeepInput';
import { QuickForm } from './QuickForm';
import { Result } from './Result';

/** The assumptions this form changes, by name. */
function ownAssumptions(form: FormState): string[] {
  const { washKwh, dishKwh } = defaultForm();
  const changed = { ...form.edits, ...(form.washKwh !== washKwh && { washKwh }), ...(form.dishKwh !== dishKwh && { dishKwh }) };
  return ITEMS.filter((i) => i.key in changed).map((i) => i.label.toLowerCase());
}

/** What a calculation used, to see later whether something has changed since. */
const inputOf = (form: FormState, upload: Upload | null) => ({ text: form.source + toText(form), file: form.source === 'bestand' ? upload : null });

type Status = 'idle' | 'busy' | 'data-error' | 'error';
const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  busy: 'Bezig met rekenen…',
  'data-error': 'De gegevens konden niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.',
  error: 'Er ging iets mis bij het rekenen. Probeer het opnieuw.',
};
const FIELD_ORDER = Object.keys(defaultForm());
const rank = (id: string) => (id === 'csvFile' ? 0 : FIELD_ORDER.includes(id) ? FIELD_ORDER.indexOf(id) : FIELD_ORDER.length); // edits.* sit below the form
const byFormOrder = (errors: FieldErrors) => (Object.entries(errors) as [string, string][]).sort(([a], [b]) => rank(a) - rank(b));

export default function Calculator() {
  const calc = useRef<ReturnType<typeof createCalculator>>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [upload, setUpload] = useState<Upload | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<CalcResult | null>(null);
  const [used, setUsed] = useState<ReturnType<typeof inputOf> | null>(null);
  const [focusErrors, setFocusErrors] = useState(0);
  const [edited, setEdited] = useState(false);
  const [ready, setReady] = useState(false);
  const [filled, setFilled] = useState('');
  const [showAssumptions, setShowAssumptions] = useState(false);
  const fills = useRef(0);

  // After hydration: fill in a shared link (also one pasted into an open tab), or else what was saved here.
  useEffect(() => {
    const fill = (f: FormState, message: string) => {
      const own = ownAssumptions(f);
      fills.current++;
      setForm(f);
      setErrors({});
      setEdited(false);
      setStatus('idle');
      setResult(null);
      setShowAssumptions(own.length > 0); // they are behind the result otherwise, where nobody can see or correct them yet
      setFilled(own.length ? `${message} Er zijn ook eigen waarden voor: ${own.join(', ')}. Je vindt ze onder de knop Bereken.` : message);
    };
    const readLink = () => {
      const shared = fromText(location.hash);
      if (!shared) return false;
      history.replaceState(null, '', location.pathname + location.search); // the numbers don't stay in the address
      fill(shared, 'We hebben de getallen uit de link ingevuld. Controleer ze en klik op Bereken.');
      return true;
    };
    if (!readLink()) {
      const saved = load();
      if (saved) fill(saved, 'We hebben je bewaarde getallen ingevuld.');
    }
    setReady(true); // the browser tests wait for data-ready
    window.addEventListener('hashchange', readLink);
    return () => window.removeEventListener('hashchange', readLink);
  }, []);

  useEffect(() => {
    if (!focusErrors) return;
    const first = byFormOrder(errors)[0];
    const el = first && document.getElementById(first[0]);
    el?.closest('details')?.setAttribute('open', ''); // an assumption field may sit in the closed panel
    el?.focus();
  }, [focusErrors, errors]);

  const onEdit = (key: AssumptionKey, value: string) => {
    setEdited(true);
    setForm((f) => (key === 'washKwh' || key === 'dishKwh' ? { ...f, [key]: value } : { ...f, edits: { ...f.edits, [key]: value } }));
  };

  const submit = async () => {
    const v = validate(form, upload?.state === 'ok' ? upload.usage : null);
    if (!v.ok) {
      setErrors(v.errors);
      setFocusErrors((n) => n + 1);
      return;
    }
    setErrors({});
    setEdited(false);
    setStatus('busy');
    calc.current ??= createCalculator();
    const before = fills.current;
    try {
      const r = await calc.current.calculate(v.input);
      if (before !== fills.current) return; // a link filled in other numbers meanwhile
      setResult(r);
      setUsed(inputOf(form, upload));
      setStatus('idle');
    } catch (e) {
      if (before !== fills.current) return;
      const msg = (e as Error).message;
      if (msg === 'stale') return;
      setStatus(msg === 'data' ? 'data-error' : 'error');
    }
  };

  // a good file answers "choose a file first" at once; the other errors wait for the next click
  const shown = { ...errors };
  if (upload?.state === 'ok') delete shown.csvFile;
  const listed = byFormOrder(shown);
  const now = inputOf(form, upload);
  const changed = result && used && status !== 'busy' && (now.text !== used.text || now.file !== used.file);
  return (
    // on paper the advice comes first and the form last
    <div data-ready={ready || undefined} className="print:flex print:flex-col">
      {!ready && (
        // In the page's HTML, and shown by CSS after some seconds: it has to work when no script does.
        <div className="start-hint">
          <p className="mt-4 rounded border-2 border-current p-4">
            Doet de rekentool niets? Ververs de pagina. Helpt dat niet, dan is je browser misschien te oud. Werk je browser bij
            of probeer een ander apparaat. Alle andere pagina's werken wel.
          </p>
        </div>
      )}
      <p role="status" className="mt-4 font-semibold">
        {filled}
      </p>
      {listed.length > 0 && (
        <div className="mt-6 rounded border-2 border-error p-4">
          <h2 className="font-bold text-error">Controleer deze velden:</h2>
          <ul className="mt-2 list-disc pl-6">
            {listed.map(([id, msg]) => (
              <li key={id}>
                <a href={`#${id}`}>{msg}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <QuickForm
        form={form}
        errors={shown}
        onChange={(p) => setForm((f) => ({ ...f, ...p }))}
        upload={upload}
        onUpload={setUpload}
        onSubmit={submit}
        busy={status === 'busy'}
      />

      <div role="status">
        {changed && (
          <p className="mt-8 rounded border-2 border-current p-4">
            Let op: je hebt iets veranderd na dit advies. Het advies hoort nog bij wat je eerst had ingevuld.
            <span className="print:hidden"> Klik op Bereken voor een nieuw advies.</span>
          </p>
        )}
      </div>
      <div aria-live="polite" className="mt-8 text-xl font-bold">
        {status === 'idle' && result ? verdictText(result) : STATUS_TEXT[status]}
      </div>
      {(status === 'data-error' || status === 'error') && (
        <button type="button" onClick={submit} className="mt-2 min-h-11 rounded border-2 border-current px-5 py-3 font-semibold">
          Opnieuw proberen
        </button>
      )}
      {!result && showAssumptions && <Assumptions form={form} errors={errors} onEdit={onEdit} open />}
      {result && (
        <Result result={result}>
          <Assumptions form={form} errors={errors} onEdit={onEdit} result={result} />
          {edited && (
            <button type="button" onClick={submit} disabled={status === 'busy'} className="mt-4 min-h-11 rounded bg-accent px-5 py-3 font-semibold text-on-accent">
              Opnieuw berekenen
            </button>
          )}
        </Result>
      )}
      <KeepInput form={form} />
    </div>
  );
}
