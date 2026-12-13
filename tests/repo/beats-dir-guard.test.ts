import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { beatsDir } from '../../tools/ci/beats';

describe('beats folder isolation', () => {
  it('beatsDir honours TTE_BEATS_DIR', () => {
    const prev = process.env.TTE_BEATS_DIR;
    process.env.TTE_BEATS_DIR = '/x/beats';
    try {
      expect(beatsDir()).toBe('/x/beats');
    } finally {
      if (prev === undefined) delete process.env.TTE_BEATS_DIR;
      else process.env.TTE_BEATS_DIR = prev;
    }
  });

  it('tte-run.sh honours the same override', () => {
    expect(readFileSync(join(process.cwd(), 'tools/ci/launchd/tte-run.sh'), 'utf8')).toContain('TTE_BEATS_DIR');
  });

  it('every test file that uses beatsDir, readBeat or tte-run.sh sets TTE_BEATS_DIR', () => {
    const files = execFileSync('git', ['grep', '-lE', 'beatsDir|readBeat|spawnSync.*tte-run', '--', 'tests'], {
      encoding: 'utf8', timeout: 30_000,
    })
      .split('\n')
      .filter((f) => f && !f.endsWith('beats-dir-guard.test.ts'));
    const bad = files.filter((f) => !readFileSync(join(process.cwd(), f), 'utf8').includes('TTE_BEATS_DIR'));
    expect(bad).toEqual([]);
  });
});
