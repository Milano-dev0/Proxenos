// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { report } from '../../scripts/report';

const TITLE = 'De site werkt niet';
const RUN = 'https://github.com/o/r/actions/runs/1';

/** Runs report() with a stand-in for the gh command; returns the calls that change something. */
function run(ok: boolean, open: { number: number; title: string }[]) {
  const calls: string[][] = [];
  report({ title: TITLE, ok, advice: 'Kijk in Cloudflare.', runUrl: RUN, owner: 'o' }, (args) => {
    if (args[1] === 'list') return JSON.stringify(open);
    calls.push(args);
    return '';
  });
  return calls;
}

describe('report', () => {
  it('opens one issue with the label, the owner, the advice and a link to the run', () => {
    const calls = run(false, []);
    expect(calls.map((c) => c.slice(0, 2).join(' '))).toEqual(['label create', 'issue create']);
    const text = calls[1].join(' ');
    for (const part of [TITLE, '--label automatisch', '--assignee o', 'Kijk in Cloudflare.', RUN]) expect(text).toContain(part);
  });

  it('stays silent while the same problem is still open', () => {
    expect(run(false, [{ number: 7, title: TITLE }])).toEqual([]);
  });

  it('does not take a title that only looks like it for the same problem', () => {
    expect(run(false, [{ number: 7, title: `${TITLE} op Safari` }]).map((c) => c[1])).toEqual(['create', 'create']);
  });

  it('closes the issue, with a comment, when the check passes again', () => {
    const calls = run(true, [{ number: 7, title: TITLE }, { number: 8, title: 'Iets anders' }]);
    expect(calls).toHaveLength(1);
    expect(calls[0].slice(0, 3)).toEqual(['issue', 'close', '7']);
    expect(calls[0].join(' ')).toContain(RUN);
  });

  it('closes every copy: two runs at the same time can each open one', () => {
    expect(run(true, [{ number: 7, title: TITLE }, { number: 9, title: TITLE }]).map((c) => c[2])).toEqual(['7', '9']);
  });

  it('does nothing when all is well', () => expect(run(true, [])).toEqual([]));
});
