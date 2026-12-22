// SPDX-License-Identifier: AGPL-3.0-or-later
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filesMissingSpdx } from '../scripts/check-spdx';
import { liveDomainProblems } from '../src/config/business';
import { CSP_DIRECTIVES } from '../src/config/csp';

describe('repo hygiene', () => {
  it('every source file carries the AGPL SPDX header', () => {
    expect(filesMissingSpdx()).toEqual([]);
  });

  it('no local-only Claude/skills path is tracked', () => {
    const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n');
    const forbidden =
      /^(CLAUDE\.md|CLAUDE\.local\.md|AGENTS\.md|\.mcp\.json|skills-lock\.json|(\.claude|\.agents|\.ponytail|\.superpowers|docs\/superpowers|\.worktrees|worktrees)\/)/;
    expect(tracked.filter((f) => forbidden.test(f))).toEqual([]);
  });
});

describe('security headers', () => {
  const file = readFileSync('public/_headers', 'utf8').split(/\r?\n/).filter((l) => !l.startsWith('#')).join('\n');
  const everywhere = Object.fromEntries(
    [...file.split(/\n(?=\S)/).find((b) => b.trim().startsWith('/*'))!.matchAll(/^\s+([\w-]+): (.+)$/gm)].map((m) => [m[1], m[2]]),
  );

  it('limits every response, also the worker script: a worker follows its own headers, not the policy in the page', () => {
    const policy = everywhere['Content-Security-Policy'].split('; ');
    expect(policy).toEqual(["connect-src 'self'", "base-uri 'self'", "form-action 'none'", "object-src 'none'", "frame-ancestors 'none'"]);
    expect(CSP_DIRECTIVES).toEqual(expect.arrayContaining(policy.filter((d) => !d.startsWith('frame-ancestors')))); // not allowed in a <meta>
    expect(CSP_DIRECTIVES).toContain("default-src 'self'");
  });

  it("leaves scripts and styles to the policy in the page: here they would block Astro's hashed inline scripts", () => {
    expect(file).not.toMatch(/script-src|style-src|default-src/);
  });

  it('sets the other security headers and keeps copying a link possible', () => {
    expect(everywhere).toMatchObject({
      'Strict-Transport-Security': 'max-age=31536000',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    for (const off of ['camera', 'microphone', 'geolocation', 'payment', 'usb']) expect(everywhere['Permissions-Policy']).toContain(`${off}=()`);
    expect(everywhere['Permissions-Policy']).toContain('clipboard-write=(self)');
  });
});

describe('Cloudflare Workers', () => {
  it('keeps the workers.dev test address, and only that one, out of search engines', () => {
    const rules = readFileSync('public/_headers', 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
    const noindex = rules.flatMap((l, i) => (/^\s+X-Robots-Tag: noindex$/.test(l) ? [rules[i - 1]] : []));
    expect(noindex).toEqual(['https://:worker.:subdomain.workers.dev/*']);
  });

  it('serves the built files without any server code', () => {
    const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')) as Record<string, unknown>;
    expect(config).toMatchObject({ name: 'proxenos', assets: { directory: './dist', not_found_handling: '404-page' } });
    expect(config, 'preview builds fail without this block, even when it is empty').toHaveProperty('previews');
    expect(config).not.toHaveProperty('main');
    expect(liveDomainProblems(config), 'fill these in in src/config/business.ts before connecting a domain').toEqual([]);
  });
});

describe('GitHub workflows', () => {
  const files = readdirSync('.github/workflows').map((f) => [f, readFileSync(`.github/workflows/${f}`, 'utf8').replace(/\r\n/g, '\n')] as const);
  /** Each job's own block of lines, by name. */
  const jobs = (yml: string) => yml.split(/^jobs:\n/m)[1].split(/^(?= {2}[\w-]+:\n)/m).filter((b) => /^ {2}\w/.test(b));

  it.each(files)('%s: no rights by default, pinned actions, a time limit, and no token left behind', (_, yml) => {
    expect(yml).toMatch(/^permissions: \{\}$/m);
    const uses = [...yml.matchAll(/uses: (.+)/g)].map((m) => m[1]).filter((u) => !u.startsWith('./'));
    expect(uses.filter((u) => !/^[\w./-]+@[0-9a-f]{40} # v\d/.test(u))).toEqual([]);
    for (const job of jobs(yml)) if (!/^ {4}uses:/m.test(job)) expect(job).toMatch(/^ {4}timeout-minutes: \d+$/m);
    const checkouts = yml.split(/uses: actions\/checkout@/).slice(1);
    for (const c of checkouts) expect(c.split(/\n\s+- /)[0]).toMatch(/persist-credentials: false/);
  });
});

describe('the automation is careful', () => {
  const read = (f: string) => readFileSync(`.github/workflows/${f}.yml`, 'utf8').replace(/\r\n/g, '\n');

  it('takes a Dependabot PR out of auto-merge when something about it is not right', () => {
    const steps = read('auto-merge').split(/\n {6}- /);
    expect(steps.find((s) => s.includes('/commits'))).toContain('verification.verified');
    const last = steps.at(-1)!;
    expect(last).toContain('if: ${{ failure() ||');
    expect(last).toContain('--disable-auto');
  });

  it('says "De site werkt niet" only when the test itself failed, not its preparation', () => {
    const monitor = read('monitor');
    expect(monitor).toContain('ok: ${{ needs.smoke.outputs.test == \'success\' }}');
    expect(monitor).toContain("contains(fromJSON('[\"success\", \"failure\"]'), needs.smoke.outputs.test)");
  });

  it('notices when the newest version does not reach the live site', () => expect(read('monitor')).toContain('compare/'));

  it('handles two reports about the same problem one after the other', () => expect(read('report')).toContain('group: report-${{ inputs.title }}'));
});
