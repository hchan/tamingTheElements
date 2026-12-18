import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCompareRows } from '../../tools/sim/ability-usage';

const dir = join(process.cwd(), '.scratch', 'ability-usage-load-compare-rows-test');

describe('loadCompareRows', () => {
  it('wraps an unreadable path with the path and the cause', () => {
    const path = join(dir, 'missing.json');
    let err: Error | undefined;
    try { loadCompareRows(path); } catch (e) { err = e as Error; }
    expect(err?.message).toContain(`--compare file is not readable: ${path} (`);
    expect(err?.message).toContain('ENOENT');
    expect((err?.cause as NodeJS.ErrnoException).code).toBe('ENOENT');
    expect((err?.cause as Error).message).toContain(path);
  });

  it('wraps a parse failure as not valid ability-usage JSON', () => {
    mkdirSync(dir, { recursive: true });
    const path = join(dir, 'bad.json');
    writeFileSync(path, '{not json');
    expect(() => loadCompareRows(path)).toThrow(`--compare file is not valid ability-usage JSON: ${path} (`);
  });

  it('wraps a missing rows array with the inner message', () => {
    mkdirSync(dir, { recursive: true });
    const path = join(dir, 'norows.json');
    writeFileSync(path, '{}');
    expect(() => loadCompareRows(path)).toThrow(/not valid ability-usage JSON: .*no "rows" array/);
  });

  it('returns the rows of a valid file', () => {
    mkdirSync(dir, { recursive: true });
    const path = join(dir, 'ok.json');
    writeFileSync(path, '{"rows":[]}');
    expect(loadCompareRows(path)).toEqual([]);
  });
});
