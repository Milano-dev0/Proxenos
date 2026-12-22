// SPDX-License-Identifier: AGPL-3.0-or-later
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultForm, type FormState } from '../../src/app/form';
import { forget, fromText, load, save, shareLink, toText } from '../../src/app/keep';

const filled: FormState = {
  ...defaultForm(),
  importNormal: '1637',
  kWp: '4,5',
  orientation: 'eastWest',
  dalMode: 'enexis',
  dishwasherDaytime: false,
  evHomeDaytime: true,
  washKwh: '',
  edits: { roundTrip: '88' },
};

describe('the text for saving and sharing', () => {
  it('gives back exactly what was typed', () => expect(fromText(toText(filled))).toEqual(filled));
  it('is readable', () => expect(toText({ ...defaultForm(), importNormal: '1637' })).toMatch(/^v=1&importNormal=1637&/));
  it('also holds what equals our default today: a later default must not change saved numbers', () => {
    const given = new URLSearchParams(toText(defaultForm()));
    const fields = Object.keys(defaultForm()).filter((k) => k !== 'source' && k !== 'edits');
    expect([...given.keys()].sort()).toEqual(['v', ...fields].sort());
    expect(given.get('normalPerKwh')).toBe('0,27');
  });
  it('never says that a file was used', () => expect(toText({ ...filled, source: 'bestand' })).toBe(toText(filled)));
  it('leaves out an emptied assumption', () => expect(toText({ ...defaultForm(), edits: { roundTrip: '' } })).not.toContain('edits'));

  it.each(['', '#', '#importNormal', '#inhoud', '#v=2&kWp=4', 'kWp=4'])('is not found in "%s"', (t) => expect(fromText(t)).toBeNull());

  it('ignores unknown fields and wrong values', () => {
    const hostile = `#v=1&orientation=up&contractKind=x&dalMode=<b>&evHomeDaytime=yes&source=bestand&edits=1&edits.hack=1&edits.toString=1&__proto__=1&toString=1&kWp=${'9'.repeat(500)}`;
    expect(fromText(hostile)).toEqual(defaultForm());
  });

  it('puts the input after the # only', () => {
    const url = new URL(shareLink(filled, 'https://example.nl/bereken/#inhoud'));
    expect([url.pathname, url.search]).toEqual(['/bereken/', '']);
    expect(fromText(url.hash)).toEqual(filled);
  });
});

describe('saving on this device', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('saves, loads and forgets', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      setItem: (k: string, v: string) => store.set(k, v),
      getItem: (k: string) => store.get(k) ?? null,
      removeItem: (k: string) => store.delete(k),
    });
    expect(load()).toBeNull();
    expect(save(filled)).toBe(true);
    expect([...store.keys()]).toEqual(['proxenos-invoer']);
    expect(load()).toEqual(filled);
    forget();
    expect(store.size).toBe(0);
  });

  it('survives a browser that blocks storage', () => {
    const blocked = () => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('localStorage', { setItem: blocked, getItem: blocked, removeItem: blocked });
    expect(save(filled)).toBe(false);
    expect(load()).toBeNull();
    expect(forget).not.toThrow();
  });
});
