// SPDX-License-Identifier: AGPL-3.0-or-later
// Finds syntax in a built file that Safari 13 (iOS 13) can't read. See docs/browser-support.md.
// shortcut: patterns, not a parser; text in a string that looks like syntax is reported too. Use a parser if that happens.

const JS: [string, RegExp][] = [
  ['optional chaining (?.)', /\?\.(?!\d)/],
  ['nullish operator (??)', /\?\?/],
  ['replaceAll', /\.replaceAll\(/],
  ['maximumFractionDigits without minimumFractionDigits', /\{(?![^{}]*minimumFractionDigits)[^{}]*maximumFractionDigits/],
];
const CSS: [string, RegExp][] = [
  ['@layer', /@layer (?!properties\b)/], // `properties` is Tailwind's own; the one default we need from it is in global.css
  ['padding-inline', /padding-inline:/],
  ['padding-block', /padding-block:/],
  ['margin-inline', /margin-inline:/],
];

export function modernSyntax(file: string, source: string): string[] {
  const rules = file.endsWith('.css') ? CSS : file.endsWith('.js') ? JS : [];
  return rules.filter(([, re]) => re.test(source)).map(([name]) => name);
}
