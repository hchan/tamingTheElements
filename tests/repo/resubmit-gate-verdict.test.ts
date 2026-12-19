import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lastVerdict } from '../../tools/ci/resubmit-verdict';

const script = resolve(__dirname, '../../tools/ci/resubmit-gate.sh');

describe('lastVerdict', () => {
  it('returns null without a verdict line', () => {
    expect(lastVerdict('rc=0\nresubmit-gate: attempt 1 rc=0 wait used 1s')).toBeNull();
  });
  it('returns the newest verdict line', () => {
    const t = 'resubmit-gate: verdict failed old one\nrc=0\nresubmit-gate: verdict resubmitted gate passed\n';
    expect(lastVerdict(t)).toBe('resubmit-gate: verdict resubmitted gate passed');
  });
  it('ignores an unknown verdict word', () => {
    expect(lastVerdict('resubmit-gate: verdict maybe x')).toBeNull();
  });
});

describe('resubmit-gate.sh verdict', () => {
  it('prints a verdict on every exit path (source check)', () => {
    const src = readFileSync(script, 'utf8');
    expect(src.match(/verdict (resubmitted|skipped|failed)/g)?.length).toBeGreaterThanOrEqual(5);
    expect(src).toContain('exit 2');
  });

  const run = (cmd: string): { out: string; log: string; code: number | null } => {
    const dir = mkdtempSync(join(tmpdir(), 'rg-verdict-'));
    try {
      mkdirSync(join(dir, 'node_modules'));
      const r = spawnSync('sh', [script, dir], { encoding: 'utf8', timeout: 30000, env: { ...process.env, TTE_RESUBMIT_CMD: cmd, TTE_RESUBMIT_PROBE_CMD: 'true', TTE_RESUBMIT_WAIT_SEC: '5' } });
      return { out: r.stdout, log: readFileSync(join(dir, '.scratch/resubmit.log'), 'utf8'), code: r.status };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it('success prints exactly one resubmitted verdict', () => {
    const r = run('true');
    expect(r.out.match(/verdict /g)?.length).toBe(1);
    expect(lastVerdict(r.out)).toMatch(/verdict resubmitted/);
    expect(lastVerdict(r.log)).toMatch(/verdict resubmitted/);
  });
  it('failure prints a failed verdict with rc', () => {
    const r = run('exit 3');
    expect(r.code).toBe(3);
    expect(lastVerdict(r.out)).toMatch(/verdict failed .*with 3/);
  });
  it('rc 94 prints skipped', () => {
    expect(lastVerdict(run('exit 94').out)).toMatch(/verdict skipped/);
  });
  it('usage error prints a failed verdict', () => {
    const r = spawnSync('sh', [script], { encoding: 'utf8', timeout: 30000 });
    expect(r.status).toBe(2);
    expect(lastVerdict(r.stdout)).toMatch(/verdict failed/);
  });
});
