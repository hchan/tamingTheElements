import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STOP_FILE, STOP_LINE, stopRequested } from '../../tools/ci/mq-runner-pure';

describe('mq-runner stop file', () => {
  it('stopRequested checks <dir>/mq-runner.stop', () => {
    const seen: string[] = [];
    expect(stopRequested((f) => (seen.push(f), false), '/d')).toBe(false);
    expect(stopRequested((f) => f === `/d/${STOP_FILE}`, '/d')).toBe(true);
    expect(seen).toEqual([`/d/${STOP_FILE}`]);
    expect(STOP_LINE).toBe('mq: runner stopped by stop file');
  });
  it('mq-runner.ts checks the stop file at the top of the loop, before picking a row', () => {
    const src = readFileSync('tools/ci/mq-runner.ts', 'utf8');
    expect(src.indexOf('stopRequested(')).toBeGreaterThan(src.indexOf('for (;;)'));
    expect(src.indexOf('stopRequested(')).toBeLessThan(src.indexOf('nextRow('));
  });
  it('mq-runner-stop.sh touches the file and prints the restart command', () => {
    const dir = mkdtempSync(join(resolve('.scratch'), 'stop-'));
    const r = spawnSync('sh', [resolve('tools/ci/mq-runner-stop.sh')], { encoding: 'utf8', timeout: 20000, env: { ...process.env, TTE_MQ_DIR: dir } });
    expect(r.status).toBe(0);
    expect(existsSync(join(dir, STOP_FILE))).toBe(true);
    expect(r.stdout).toContain('nohup sh tools/ci/mq-runner.sh >> ~/claudetmp/mq-runner.log 2>&1 &');
  });
});
