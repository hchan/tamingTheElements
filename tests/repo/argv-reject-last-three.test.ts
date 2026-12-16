import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { gateFastArgsExit } from '../../tools/ci/gate-fast';
import { runnerArgsError } from '../../tools/ci/mq-runner-pure';

describe('argv rejection of the last three scripts', () => {
  it('gate-fast: typo flags exit 2, known usage passes', () => {
    expect(gateFastArgsExit(['--forse'])).toBe(2);
    expect(gateFastArgsExit(['--base', 'abc1234', '--force', '--pc', '--mac'])).toBeUndefined();
    expect(gateFastArgsExit([])).toBeUndefined();
  });
  it('mq-runner: unknown flag or extra args rejected, one queue file passes', () => {
    expect(runnerArgsError(['--dry'])).toMatch(/unknown flag --dry[\s\S]*usage/);
    expect(runnerArgsError(['a', 'b'])).toMatch(/at most one/);
    expect(runnerArgsError([])).toBeUndefined();
    expect(runnerArgsError(['/x/mq.queue'])).toBeUndefined();
  });
  it('mq-runner and gate-fast scripts exit 2 on a typo flag', () => {
    for (const s of ['tools/ci/mq-runner.ts', 'tools/ci/gate-fast.ts']) {
      const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', s, '--no-such-flag'], { encoding: 'utf8', timeout: 180_000 });
      expect(r.status, s).toBe(2);
      expect(r.stderr, s).toMatch(/usage|unknown/i);
    }
  });
  it('relay conformance run.ts exits 2 with usage on a typo flag', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/relay-conformance/run.ts', '--no-such-flag'], { encoding: 'utf8', timeout: 180_000, env: { ...process.env, TTE_RELAY_URL: 'https://relay.example.invalid' } });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/);
  });
});
