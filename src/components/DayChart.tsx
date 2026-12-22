// SPDX-License-Identifier: AGPL-3.0-or-later
// Loaded with React.lazy, so uPlot stays out of /bereken's first load. Its CSS is imported by bereken.astro:
// the build drops CSS imported inside a lazy island chunk.
import { useEffect, useRef } from 'react';
import uPlot from 'uplot';

const HOURS = Array.from({ length: 96 }, (_, q) => q / 4);

export default function DayChart({ day, label }: { day: { load: number[]; pv: number[] }; label: string }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current!;
    const css = getComputedStyle(el);
    const ink = css.getPropertyValue('--ink').trim();
    const accent = css.getPropertyValue('--accent').trim();
    const axis = { stroke: ink, grid: { stroke: css.getPropertyValue('--muted').trim(), width: 0.5 } };
    const plot = new uPlot(
      {
        width: el.clientWidth,
        height: 240,
        scales: { x: { time: false } },
        series: [
          { label: 'Uur', value: (_, v) => (v == null ? '' : `${String(Math.floor(v)).padStart(2, '0')}:${String((v % 1) * 60).padStart(2, '0')}`) },
          { label: 'Verbruik (kW)', stroke: ink, width: 2 },
          { label: 'Zonnestroom (kW)', stroke: accent, width: 3, dash: [8, 4] },
        ],
        axes: [
          { ...axis, values: (_, ticks) => ticks.map((t) => `${String(t).padStart(2, '0')}:00`), incrs: [3, 6] },
          { ...axis, label: 'kW' },
        ],
      },
      [HOURS, day.load, day.pv],
      el,
    );
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => plot.setSize({ width: el.clientWidth, height: 240 })); // a turned phone, or larger text
    resize?.observe(el);
    return () => {
      resize?.disconnect();
      plot.destroy();
    };
  }, [day]);

  return <div ref={box} className="overflow-hidden" role="img" aria-label={label} />;
}
