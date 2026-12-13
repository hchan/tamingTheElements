import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import { hasZsh } from './helpers/has-zsh';
import { repoRoot as ROOT } from './helpers/repo-root';

mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/sh-hardening-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

/** A fake `corepack` dir: appends its args to `calls` and exits 1 when the args contain `failPattern`. */
function mockBin(name: string, failPattern: string | null): { bin: string; calls: string } {
  const dir = join(scratch, name);
  mkdirSync(dir, { recursive: true });
  const calls = join(dir, 'calls.log');
  const fail = failPattern === null ? '' : `case "$*" in *"${failPattern}"*) exit 1 ;; esac`;
  writeFileSync(join(dir, 'corepack'), `#!/bin/sh\necho "$*" >> "${calls}"\n${fail}\nexit 0\n`);
  chmodSync(join(dir, 'corepack'), 0o755);
  return { bin: dir, calls };
}

describe('sh scripts hardening', () => {
  it('mat.sh without an out argument stops at once and starts no run', () => {
    const m = mockBin('mat', null);
    const r = spawnSync('bash', [join(ROOT, 'tools/sim/low-races/mat.sh')], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${m.bin}:${process.env.PATH ?? ''}` },
      timeout: 60_000,
    });
    expect(r.status).not.toBe(0);
    expect(existsSync(m.calls)).toBe(false);
  });

  it('mat.sh stops on the first failed run', () => {
    const m = mockBin('mat2', 'h.mts');
    const out = join(scratch, 'mat-out.txt');
    const r = spawnSync('bash', [join(ROOT, 'tools/sim/low-races/mat.sh'), out], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${m.bin}:${process.env.PATH ?? ''}` },
      timeout: 60_000,
    });
    expect(r.status).not.toBe(0);
    expect(readFileSync(m.calls, 'utf8').trim().split('\n')).toHaveLength(1);
  });

  it.each(['-c', '-o', '-e', '-w'])('remote-run.sh with %s as last argument exits 2 with a message', (flag) => {
    const r = spawnSync('bash', [join(ROOT, 'tools/dev/remote-run.sh'), flag], {
      encoding: 'utf8',
      env: { ...process.env, TMPDIR: '', TTE_REMOTE: 'none' },
      timeout: 10000,
      killSignal: 'SIGKILL',
    });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain(flag);
  });

  it('remote-run.sh has no /tmp fallback', () => {
    expect(readFileSync(join(ROOT, 'tools/dev/remote-run.sh'), 'utf8')).not.toContain('/tmp');
  });

  it.skipIf(!hasZsh)('ai-measure.sh reports a failed classic s2 run in a dir with a space', () => {
    const m = mockBin('ai', 'classic --seeds 2');
    const out = join(scratch, 'out dir');
    const r = spawnSync('zsh', [join(ROOT, 'tools/sim/ai-measure.sh'), out], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${m.bin}:${process.env.PATH ?? ''}` },
      timeout: 60_000,
    });
    expect(r.status).toBe(0);
    const log = readFileSync(join(out, 'status.log'), 'utf8');
    expect(log).toMatch(/classic done [1-9]/);
    expect(log).toContain('ALLDONE');
    expect(existsSync(join(out, 'classic-s6.json'))).toBe(true);
  });
});
