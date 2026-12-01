import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newestFirst, pruneStamps } from '../../tools/ci/gate-git';

const enoent = (): Error => Object.assign(new Error('ENOENT: gone'), { code: 'ENOENT' });

describe('gate stamp ENOENT races with a concurrent gate', () => {
  let dir = '';
  beforeAll(() => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    dir = mkdtempSync(join(process.cwd(), '.scratch', 'stamp-enoent-'));
    for (let i = 0; i < 205; i++) writeFileSync(join(dir, `commit-${String(i)}.json`), '{}');
  });
  afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

  it('newestFirst skips a name that vanishes between readdir and stat', () => {
    const stat = (p: string): { mtimeMs: number } => {
      if (p.endsWith('commit-3.json')) throw enoent();
      return { mtimeMs: 1 };
    };
    const names = newestFirst(dir, 'commit', stat);
    expect(names).toHaveLength(204);
    expect(names).not.toContain('commit-3.json');
  });

  it('pruneStamps tolerates a file already unlinked by another gate', () => {
    const seen: string[] = [];
    const unlink = (p: string): void => {
      seen.push(p);
      throw enoent();
    };
    expect(() => { pruneStamps(dir, 'commit', undefined, unlink); }).not.toThrow();
    expect(seen.length).toBeGreaterThan(0);
  });

  it('other errors still throw', () => {
    const unlink = (): void => {
      throw Object.assign(new Error('EACCES'), { code: 'EACCES' });
    };
    expect(() => { pruneStamps(dir, 'commit', undefined, unlink); }).toThrow(/EACCES/);
  });
});
