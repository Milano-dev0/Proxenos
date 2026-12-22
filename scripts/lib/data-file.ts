// SPDX-License-Identifier: AGPL-3.0-or-later
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

/** Writes the file, unless only fetchedOn would change: then there is nothing new to publish. Returns whether it wrote. */
export function writeData<T extends { fetchedOn: string }>(path: string, data: T): boolean {
  const undated = (d: object) => JSON.stringify({ ...d, fetchedOn: '' });
  if (existsSync(path) && undated(JSON.parse(readFileSync(path, 'utf8')) as object) === undated(data)) return false;
  writeFileSync(path, JSON.stringify(data));
  return true;
}
