// SPDX-License-Identifier: AGPL-3.0-or-later
// Meter export (text) -> a year of usage, a question about the columns, or a problem.
import { detect, readTable, type Columns, type Table } from './table';
import { toUsage, type Problem, type Usage } from './usage';

export type Upload =
  | { state: 'ok'; name: string; usage: Usage }
  | { state: 'map'; name: string; table: Table; columns: Columns; warning: 'kwh-meter' | Problem | null }
  | { state: 'error'; name: string; problem: Problem };

/** Problems that choosing other columns can solve. */
const COLUMN_PROBLEMS: Problem[] = ['no-time', 'no-numbers', 'same-column', 'double-times', 'implausible'];

export function readColumns(name: string, table: Table, columns: Columns): Upload {
  const r = toUsage(table, columns);
  if (r.ok) return { state: 'ok', name, usage: r.usage };
  if (COLUMN_PROBLEMS.includes(r.problem)) return { state: 'map', name, table, columns, warning: r.problem };
  return { state: 'error', name, problem: r.problem };
}

export function read(name: string, text: string): Upload {
  const table = readTable(text);
  if (!table) return { state: 'error', name, problem: 'empty' };
  const { format, columns } = detect(table);
  if (format === 'gas-water') return { state: 'error', name, problem: 'gas-water' };
  if (format === 'p1') return readColumns(name, table, columns);
  return { state: 'map', name, table, columns, warning: format === 'kwh-meter' ? format : null };
}
