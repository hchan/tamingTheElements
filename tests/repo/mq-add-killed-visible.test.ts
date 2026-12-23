import { spawn } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { scratchDir } from './helpers/scratch-root';

const SCRIPT = resolve('tools/ci/mq-add.sh');
const dirs: string[] = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

/** Starts mq-add.sh with a fake `corepack` that sleeps (a slow guard), sends `signal` once "start" is printed, returns the outcome. */
function killedRun(signal: NodeJS.Signals): Promise<{ code: number | null; err: string; log: string }> {
  const dir = scratchDir('mq-kill-');
  dirs.push(dir);
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'corepack'), '#!/bin/sh\nsleep 3\n');
  chmodSync(join(bin, 'corepack'), 0o755);
  return new Promise((done) => {
    const p = spawn('sh', [SCRIPT, 'some-branch'], {
      cwd: dir,
      timeout: 60_000,
      env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ''}`, TTE_MQ_DIR: dir, MQ_QUEUE_FILE: join(dir, 'mq.queue') },
    });
    let err = '';
    let sent = false;
    p.stderr.on('data', (c: Buffer) => {
      err += c.toString();
      if (!sent && err.includes('mq-add: start some-branch')) { sent = true; setTimeout(() => p.kill(signal), 500); }
    });
    p.on('close', (code) => {
      let log = '';
      try { log = readFileSync(join(dir, 'mq-runner.log'), 'utf8'); } catch { /* no log */ }
      done({ code, err, log });
    });
  });
}

describe('mq-add.sh makes a killed run visible', () => {
  it('SIGTERM before the row is written prints KILLED, logs it and exits 143', async () => {
    const r = await killedRun('SIGTERM');
    expect(r.err).toContain('mq-add: start some-branch');
    expect(r.err).toContain('mq-add: KILLED some-branch before queueing (signal TERM); NOT queued');
    expect(r.log).toContain('mq-add: KILLED some-branch before queueing (signal TERM); NOT queued');
    expect(r.code).toBe(143);
  });

  it('SIGHUP names its own signal', async () => {
    const r = await killedRun('SIGHUP');
    expect(r.err).toContain('(signal HUP); NOT queued');
    expect(r.code).toBe(143);
  });
});
