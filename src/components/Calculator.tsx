// SPDX-License-Identifier: AGPL-3.0-or-later
// The /bereken island: form, live verdict, result. The engine and data load on the first calculation only.
import { useEffect, useRef, useState } from 'react';
import { createCalculator, type CalcResult } from '../app/calc';
import { defaultForm, validate, type FieldErrors, type FormState } from '../app/form';
import { verdictText } from '../app/format';
import { QuickForm } from './QuickForm';
import { Result } from './Result';

type Status = 'idle' | 'busy' | 'data-error' | 'error';
const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  busy: 'Bezig met rekenen…',
  'data-error': 'De gegevens konden niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.',
  error: 'Er ging iets mis bij het rekenen. Probeer het opnieuw.',
};
const FIELD_ORDER = Object.keys(defaultForm());
const byFormOrder = (errors: FieldErrors) =>
  (Object.entries(errors) as [string, string][]).sort(([a], [b]) => FIELD_ORDER.indexOf(a) - FIELD_ORDER.indexOf(b));

export default function Calculator() {
  const calc = useRef<ReturnType<typeof createCalculator>>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<CalcResult | null>(null);
  const [focusErrors, setFocusErrors] = useState(0);

  useEffect(() => {
    if (!focusErrors) return;
    const first = byFormOrder(errors)[0];
    if (first) document.getElementById(first[0])?.focus();
  }, [focusErrors, errors]);

  const submit = async () => {
    const v = validate(form);
    if (!v.ok) {
      setErrors(v.errors);
      setFocusErrors((n) => n + 1);
      return;
    }
    setErrors({});
    setStatus('busy');
    calc.current ??= createCalculator();
    try {
      setResult(await calc.current.calculate(v.input));
      setStatus('idle');
    } catch (e) {
      const msg = (e as Error).message;
      if (msg === 'stale') return;
      setStatus(msg === 'data' ? 'data-error' : 'error');
    }
  };

  const listed = byFormOrder(errors);
  return (
    <div>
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
      <QuickForm form={form} errors={errors} onChange={(p) => setForm((f) => ({ ...f, ...p }))} onSubmit={submit} busy={status === 'busy'} />

      <div aria-live="polite" className="mt-8 text-xl font-bold">
        {status === 'idle' && result ? verdictText(result) : STATUS_TEXT[status]}
      </div>
      {(status === 'data-error' || status === 'error') && (
        <button type="button" onClick={submit} className="mt-2 min-h-11 rounded border-2 border-current px-5 py-3 font-semibold">
          Opnieuw proberen
        </button>
      )}
      {result && status !== 'busy' && <Result result={result} />}
    </div>
  );
}
