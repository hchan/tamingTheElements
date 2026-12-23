import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterAll, describe, expect, it } from 'vitest';
import { GATE_LOGS_DIR, stepLogger } from '../../tools/ci/gate';
import { stampDir } from '../../tools/ci/gate-git';

const scratch = join(import.meta.dirname, '../../.scratch');
mkdirSync(scratch, { recursive: true });
const repo = mkdtempSync(join(scratch, 'step-log-'));
afterAll(() => {
  rmSync(repo, { recursive: true, force: true });
});

describe('gate step logs (pc-lane-stale-files-1222)', () => {
  it('a second gate run in the same clone does not keep the first run output', () => {
    spawnSync('git', ['init', '-q', repo], { timeout: 30000 });
    const file = join(stampDir(repo), GATE_LOGS_DIR, 'test.log');
    const first = stepLogger(repo, false);
    first('test', 'FAIL old job\n');
    first('test', 'more old\n');
    expect(readFileSync(file, 'utf8')).toBe('FAIL old job\nmore old\n');
    const second = stepLogger(repo, false);
    second('test', 'new job\n');
    second('test', 'tail\n');
    expect(readFileSync(file, 'utf8')).toBe('new job\ntail\n');
  });
});
