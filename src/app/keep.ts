// SPDX-License-Identifier: AGPL-3.0-or-later
// What was typed, as readable text: 'v=1&importNormal=1637&…'. Saved on the device or put after the # of a link.
// Only fields that differ from the defaults; never the meter file, or that one was used.
// A link can come from anyone, so reading accepts known fields with a fitting value and nothing else.
import { GRID_OPERATORS } from '../config/tariffs-2027';
import { defaultForm, type EditKey, type FormState } from './form';
import { EDIT_LABELS } from './format';

const KEY = 'proxenos-invoer';
const MAX_LENGTH = 40;
const CHOICES: Partial<Record<keyof FormState, string[]>> = {
  orientation: ['south', 'eastWest', 'east', 'west'],
  contractKind: ['vast', 'dynamisch'],
  dalMode: [...GRID_OPERATORS.map((o) => o.id), 'een', 'eigen'],
};

export function toText({ edits, ...form }: FormState): string {
  const defaults = defaultForm();
  const out = new URLSearchParams({ v: '1' });
  for (const [key, value] of Object.entries(form) as [Exclude<keyof FormState, 'edits'>, string | boolean][]) {
    if (key !== 'source' && value !== defaults[key]) out.set(key, typeof value === 'boolean' ? String(Number(value)) : value);
  }
  for (const [key, value] of Object.entries(edits)) if (value) out.set(`edits.${key}`, value);
  return out.toString();
}

export function fromText(text: string): FormState | null {
  const given = new URLSearchParams(text.replace(/^#/, ''));
  if (given.get('v') !== '1') return null;
  const { edits, ...form } = defaultForm();
  const fields = form as Record<string, string | boolean>;
  for (const key of Object.keys(fields)) {
    const value = given.get(key);
    if (key === 'source' || value === null || value.length > MAX_LENGTH) continue;
    if (typeof fields[key] === 'boolean') {
      if (value === '0' || value === '1') fields[key] = value === '1';
    } else if (CHOICES[key as keyof FormState]?.includes(value) ?? true) fields[key] = value;
  }
  for (const key of Object.keys(EDIT_LABELS) as EditKey[]) {
    const value = given.get(`edits.${key}`);
    if (value && value.length <= MAX_LENGTH) edits[key] = value;
  }
  return { ...form, edits };
}

export const shareLink = (form: FormState, page: string): string => `${page.split('#')[0]}#${toText(form)}`;

/** Browsers can block storage (private window, settings): then saving fails and the calculator goes on. */
export function save(form: FormState): boolean {
  try {
    localStorage.setItem(KEY, toText(form));
    return true;
  } catch {
    return false;
  }
}

export function load(): FormState | null {
  try {
    return fromText(localStorage.getItem(KEY) ?? '');
  } catch {
    return null;
  }
}

export function forget(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing could be saved either
  }
}
