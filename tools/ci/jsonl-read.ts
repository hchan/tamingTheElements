/**
 * Shared JSONL reader helper for the CI ledgers: lines that do not parse as JSON (torn by a writer that died mid-row, or
 * corrupt) are counted instead of vanishing, so a damaged ledger no longer reads as fewer runs without a signal.
 */
export interface JsonlParse<T> {
  rows: T[];
  /** Non-blank lines that failed JSON.parse. Lines that parse but fail `accept` are not torn. */
  torn: number;
}

/** Parse JSONL text. `accept` maps a parsed value to a row, or undefined to drop it (not counted as torn). */
export function parseJsonl<T>(text: string, accept: (v: unknown) => T | undefined): JsonlParse<T> {
  const rows: T[] = [];
  let torn = 0;
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue;
    let v: unknown;
    try {
      v = JSON.parse(line);
    } catch {
      torn++;
      continue;
    }
    try {
      const r = accept(v);
      if (r !== undefined) rows.push(r);
    } catch {
      // an accept that throws on an odd shape drops that line only
    }
  }
  return { rows, torn };
}

const warned = new Set<string>();

/** One stderr line per (file, count) per process; silent for a count of 0. Returns whether it wrote. */
export function warnTorn(file: string, torn: number): boolean {
  if (torn <= 0) return false;
  const key = `${file}\0${String(torn)}`;
  if (warned.has(key)) return false;
  warned.add(key);
  process.stderr.write(`warning: ${file}: ${String(torn)} torn JSONL line${torn === 1 ? '' : 's'} skipped\n`);
  return true;
}

/** Test hook: forget which warnings were already written. */
export function resetTornWarnings(): void {
  warned.clear();
}
