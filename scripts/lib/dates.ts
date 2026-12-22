// SPDX-License-Identifier: AGPL-3.0-or-later
const DAY = 86_400_000;
const YEAR = 365;
const PRICES = 40; // a refresh on the 2nd makes 32 days normal

/** What a person or a workflow should have checked by now, each as a Dutch line. `checked` is searched to any depth. */
export function oldDates(today: Date, checked: object, pricesUntil: string): string[] {
  const age = (iso: string) => Math.floor((today.getTime() - Date.parse(iso)) / DAY);
  const old: string[] = [];
  const walk = (x: unknown, path: string) => {
    if (typeof x !== 'object' || x === null) return;
    for (const [key, v] of Object.entries(x)) {
      if (/^(checkedOn|termsCheckedOn)$/.test(key) && typeof v === 'string') {
        if (age(v) > YEAR) old.push(`${path}: gecontroleerd op ${v}`);
      } else walk(v, path ? `${path}.${key}` : key);
    }
  };
  walk(checked, '');
  if (age(pricesUntil) > PRICES) old.push(`stroomprijzen: lopen maar tot ${pricesUntil}`);
  return old;
}
