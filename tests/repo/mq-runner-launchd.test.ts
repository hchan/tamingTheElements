import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MQ_RUNNER_JOB, MQ_RUNNER_TMPL, plannedJobs, render, templateFor, varsFor } from '../../tools/ci/nightly-install';

const SCRIPT = resolve('tools/ci/mq-runner.sh');
const vars = { repo: '/r', corepack: '/c', path: '/p', home: '/h', log: '/l' };
const plist = (): string => render(readFileSync(MQ_RUNNER_TMPL, 'utf8'), varsFor(MQ_RUNNER_JOB, vars));

function testDir(): string {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'mqlaunchd-'));
}

describe('dev.tte.mq-runner LaunchAgent plist', () => {
  it('is in the default install set and picked by --mq-runner-only', () => {
    expect(plannedJobs([])).toContain(MQ_RUNNER_JOB);
    expect(plannedJobs(['--mq-runner-only'])).toEqual([MQ_RUNNER_JOB]);
  });
  it('uses its own template', () => {
    const t = { nightly: 'N', metrics: 'M', pcGate: 'P', disk: 'D', detect: 'T', mq: 'Q' };
    expect(templateFor(MQ_RUNNER_JOB, t)).toBe('Q');
  });
  it('pins label, RunAtLoad, KeepAlive, script path inside the repo and the log path', () => {
    const p = plist();
    expect(p).toContain('<key>Label</key>\n  <string>dev.tte.mq-runner</string>');
    expect(p).toMatch(/<key>RunAtLoad<\/key>\s*<true\/>/);
    expect(p).toMatch(/<key>KeepAlive<\/key>\s*<true\/>/);
    expect(p).toContain('<string>/r/tools/ci/mq-runner.sh</string>');
    expect(p).toMatch(/<key>StandardOutPath<\/key>\s*<string>\/h\/claudetmp\/mq-runner\.log<\/string>/);
    expect(p).toMatch(/<key>StandardErrorPath<\/key>\s*<string>\/h\/claudetmp\/mq-runner\.log<\/string>/);
    expect(existsSync('tools/ci/mq-runner.sh')).toBe(true);
  });
});

describe('mq-runner.sh single-instance lock', () => {
  it('a second runner exits 75 at once with a clear message while the first holds the lock', async () => {
    const d = testDir();
    const env = { ...process.env, TTE_MQ_DIR: d, TTE_MQ_RUNNER_CMD: 'sleep 30' };
    const first = spawn('sh', [SCRIPT], { env, stdio: 'ignore', timeout: 60_000 });
    try {
      for (let i = 0; i < 100 && !existsSync(join(d, 'mq-runner.lock', 'pid')); i++) await new Promise((r) => setTimeout(r, 100));
      expect(existsSync(join(d, 'mq-runner.lock', 'pid'))).toBe(true);
      const second = spawnSync('sh', [SCRIPT], { env, encoding: 'utf8', timeout: 20_000 });
      expect(second.status).toBe(75);
      expect(second.stderr).toContain('another runner is already running');
      expect(second.stderr).toContain(String(first.pid));
    } finally {
      first.kill();
      rmSync(d, { recursive: true, force: true });
    }
  });
  it('takes over a stale lock whose pid is dead and runs the command', () => {
    const d = testDir();
    try {
      mkdirSync(join(d, 'mq-runner.lock'));
      writeFileSync(join(d, 'mq-runner.lock', 'pid'), '999999\n');
      const r = spawnSync('sh', [SCRIPT], { env: { ...process.env, TTE_MQ_DIR: d, TTE_MQ_RUNNER_CMD: 'echo ran-runner' }, encoding: 'utf8', timeout: 20_000 });
      expect(r.status).toBe(0);
      expect(r.stdout).toContain('ran-runner');
      expect(readFileSync(join(d, 'mq-runner.lock', 'pid'), 'utf8').trim()).not.toBe('999999');
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});
