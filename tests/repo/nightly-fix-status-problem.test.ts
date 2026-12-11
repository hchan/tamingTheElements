import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { fixStatusProblem } from '../../tools/ci/nightly-fix-state';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const statusFile = (d: string): string => join(d, 'nightly-fix-status.json');
const dirs: string[] = [];
const fixture = (content?: string): string => {
  const d = mkdtempSync(join(scratchRoot(), 'tte-fix-status-'));
  dirs.push(d);
  if (content !== undefined) writeFileSync(statusFile(d), content);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('fixStatusProblem', () => {
  it('is undefined when there is no status file', () => {
    expect(fixStatusProblem(fixture())).toBeUndefined();
  });

  it('is undefined for a schema-1 status', () => {
    expect(fixStatusProblem(fixture('{"schema":1,"pushed":false}'))).toBeUndefined();
  });

  it('names the path and the wrong schema for schema 2', () => {
    const d = fixture('{"schema":2}');
    const p = fixStatusProblem(d);
    expect(p).toContain(statusFile(d));
    expect(p?.endsWith('has the wrong schema')).toBe(true);
  });

  it('says unreadable for text that is not JSON', () => {
    const d = fixture('not json{');
    const p = fixStatusProblem(d);
    expect(p).toContain(statusFile(d));
    expect(p?.endsWith('is unreadable or not valid JSON')).toBe(true);
  });

  it('treats a literal null as the wrong schema', () => {
    expect(fixStatusProblem(fixture('null'))?.endsWith('has the wrong schema')).toBe(true);
  });
});
