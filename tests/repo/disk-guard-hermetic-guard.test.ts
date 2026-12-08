import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

describe('disk-guard tests are hermetic against inherited env', () => {
  it('no disk-guard test spreads process.env unscrubbed', () => {
    const dir = join(process.cwd(), 'tests/repo');
    const bad = readdirSync(dir)
      .filter((f) => /^disk-guard-.*\.test\.ts$/.test(f))
      .filter((f) => /\.\.\.process\.env\b/.test(readFileSync(join(dir, f), 'utf8')));
    expect(bad).toEqual([]);
  });

  it('hermetic() drops the script knobs and keeps the rest', () => {
    const out = hermetic({ DISK_GUARD_DRY_RUN: '1', WT_CAP: '0', T1_GB: '5', PATH: '/bin' });
    expect(out).toEqual({ PATH: '/bin' });
  });
});
