import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderJob, type JobSpec } from '../../tools/ci/pc-job';

const spec: JobSpec = {
  id: '20261129-120000-short-waiter',
  lane: 'short',
  source: { sha: 'a'.repeat(40), ref: 'refs/tte-remote/x', sha256: 'b'.repeat(64), bundle: 'src.bundle' },
  command: ['corepack', 'pnpm', 'e2e'],
  env: {},
  fetch: [],
  preflight: false,
};

describe('pc-job lane cleanup', () => {
  const { jobSh } = renderJob(spec);

  it('pkills shared-TMPDIR browsers only when the lane is held', () => {
    const lines = jobSh.split('\n');
    const kill = lines.filter((l) => l.includes('pkill -f'));
    expect(kill).toHaveLength(1);
    expect(kill[0]).toContain('"$HOLDING" = 1');
    // HOLDING is set only after the lane flock succeeded.
    const flock = jobSh.indexOf('until flock');
    const hold = jobSh.indexOf('HOLDING=1\n', jobSh.indexOf('HOLDING=0') + 1);
    expect(hold).toBeGreaterThan(flock);
    expect(jobSh.indexOf('fail 95')).toBeLessThan(hold);
  });

  it('a waiter that times out on the lock never runs pkill', () => {
    const dir = resolve(mkdtempSync(join('.scratch', 'pcwaiter-')));
    try {
      const bin = join(dir, 'bin');
      mkdirSync(bin);
      const log = join(dir, 'pkill.log');
      writeFileSync(join(bin, 'pkill'), `#!/bin/bash\necho "$@" >> ${log}\n`, { mode: 0o755 });
      // Run only the generated finish()/fail() with the waiter state (HOLDING=0).
      const m = /finish\(\) \{[\s\S]*?\n\}\n/.exec(jobSh);
      expect(m).not.toBeNull();
      const script = `PATH=${bin}:$PATH\nPGID=999999\nTMPDIR=${dir}\nSAMPLER=0\nHOLDING=0\nJOB=${dir}\nOUT=${dir}\nstatus() { :; }\nkill() { :; }\n${m?.[0] ?? ''}\nfinish 95\n`;
      const r = spawnSync('bash', ['-c', script], { encoding: 'utf8', timeout: 60_000 });
      expect(r.status).toBe(95);
      const held = spawnSync('bash', ['-c', script.replace('HOLDING=0', 'HOLDING=1')], { encoding: 'utf8', timeout: 60_000 });
      expect(held.status).toBe(95);
      const out = spawnSync('bash', ['-c', `cat ${log}`], { encoding: 'utf8', timeout: 60_000 }).stdout;
      expect(out.trim().split('\n')).toHaveLength(1); // only the holder run
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
