// SPDX-License-Identifier: AGPL-3.0-or-later
// One text field: visible label, a hint with an example, and an error linked through aria-describedby.

export function Field({
  id,
  label,
  hint,
  value,
  onChange,
  error,
  inputMode = 'decimal',
  suffix,
}: {
  id: string;
  label: string;
  hint: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: 'decimal' | 'text' | 'numeric';
  /** A unit shown after the field, e.g. "kWh". */
  suffix?: string;
}) {
  const describedBy = [`${id}-hint`, suffix && `${id}-unit`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className="mt-4">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <p id={`${id}-hint`} className="text-muted">
        {hint}
      </p>
      <div className="mt-1 flex flex-wrap items-center">
        <input
          id={id}
          name={id}
          type="text"
          inputMode={inputMode}
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className="min-h-11 w-40 max-w-full rounded border-2 border-current bg-page px-3 py-2"
        />
        {suffix && <span id={`${id}-unit`} className="ml-2">{suffix}</span>}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1 font-semibold text-error">
          {error}
        </p>
      )}
    </div>
  );
}
