// SPDX-License-Identifier: AGPL-3.0-or-later
// One dropdown: visible label, an optional hint linked through aria-describedby.

const control = 'min-h-11 max-w-full rounded border-2 border-current bg-page px-3 py-2';

export function Select({ id, label, hint, value, options, onChange }: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  options: [string, string][];
  onChange: (v: string) => void;
}) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-muted">
          {hint}
        </p>
      )}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} className={`mt-1 ${control}`}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
