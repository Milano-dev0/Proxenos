// SPDX-License-Identifier: AGPL-3.0-or-later
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DayTable } from '../../src/components/DayTable';

describe('DayTable', () => {
  // quarter q of the day: load q/10 kW, PV 0 except 12:00-13:00
  const day = {
    load: Array.from({ length: 96 }, (_, q) => q / 10),
    pv: Array.from({ length: 96 }, (_, q) => (q >= 48 && q < 52 ? 2 : 0)),
  };
  const html = renderToStaticMarkup(<DayTable day={day} />).replace(/ class="[^"]*"/g, '');

  it('has 24 rows of hourly means with Dutch decimals', () => {
    expect(html.match(/<tr>/g)).toHaveLength(25); // header + 24 hours
    expect(html).toContain('<th scope="col">Uur</th><th scope="col">Verbruik (kW)</th><th scope="col">Zonnestroom (kW)</th>');
    expect(html).toContain('<th scope="row">00:00</th><td>0,15</td><td>0,00</td>'); // mean of 0, 0.1, 0.2, 0.3
    expect(html).toContain('<th scope="row">12:00</th><td>4,95</td><td>2,00</td>');
  });
});
