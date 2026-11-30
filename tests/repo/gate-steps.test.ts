import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runStep, runStepAsync } from '../../tools/ci/gate-steps';

// Scratch dir inside the worktree (never the system temp dir).
const SCRATCH = resolve(__dirname, '../../.scratch/gate-steps-test');
let dir = '';
let oldPath: string | undefined;

beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  dir = mkdtempSync(join(SCRATCH, 'w-'));
  oldPath = process.env['PATH'];
});
afterEach(() => {
  if (oldPath === undefined) delete process.env['PATH'];
  else process.env['PATH'] = oldPath;
  rmSync(dir, { recursive: true, force: true });
});

/** A fake `corepack` first on PATH: writes 40 numbered lines to stderr, then its argv, all on stderr, then exits with the given code. */
function fakeCorepack(exitCode: number): void {
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const f = join(bin, 'corepack');
  writeFileSync(f, `#!/bin/sh\nfor i in $(seq 1 40); do echo "line$i" >&2; done\necho "argv:$*" >&2\nexit ${String(exitCode)}\n`);
  chmodSync(f, 0o755);
  process.env['PATH'] = `${bin}:${oldPath ?? ''}`;
}

describe('runStep (sync)', () => {
  it('runs `corepack pnpm run <step>` and passes the exit code through', () => {
    fakeCorepack(7);
    const r = runStep(dir, 'lint', true);
    expect(r.code).toBe(7);
    expect(r.tail).toContain('argv:pnpm run lint');
  });

  it('returns code 0 on success and keeps only the last 30 lines of output', () => {
    fakeCorepack(0);
    const r = runStep(dir, 'test', true);
    expect(r.code).toBe(0);
    const lines = r.tail.split('\n');
    expect(lines).toHaveLength(30);
    expect(lines.at(-1)).toBe('argv:pnpm run test');
    expect(lines[0]).toBe('line12');
  });

  it('returns an empty tail when not quiet (output is inherited)', () => {
    fakeCorepack(0);
    const r = runStep(dir, 'x', false);
    expect(r.tail).toBe('');
    expect(r.code).toBe(0);
  });

  it('maps a spawn failure (no corepack on PATH) to code 1', () => {
    process.env['PATH'] = join(dir, 'nothing');
    expect(runStep(dir, 'x', true).code).toBe(1);
  });
});

describe('runStepAsync', () => {
  it('passes a nonzero exit code and the output tail through (argv override, no pnpm)', async () => {
    const { done } = runStepAsync(dir, 'ignored', undefined, ['sh', '-c', 'echo out; echo err >&2; exit 5']);
    const r = await done;
    expect(r.code).toBe(5);
    expect(r.out).toContain('out');
    expect(r.out).toContain('err');
    expect(r.tail).toContain('out');
  });

  it('returns code 0 and trims the tail to the last 30 lines while `out` keeps everything', async () => {
    const { done } = runStepAsync(dir, 's', undefined, ['sh', '-c', 'for i in $(seq 1 45); do echo l$i; done']);
    const r = await done;
    expect(r.code).toBe(0);
    expect(r.tail.split('\n')).toHaveLength(30);
    expect(r.tail.split('\n')[0]).toBe('l16');
    expect(r.out.trim().split('\n')).toHaveLength(45);
  });

  it('builds the command from run prefix + step when no argv is given', async () => {
    const r = await runStepAsync(dir, 'mystep', ['echo', 'ran']).done;
    expect(r.out.trim()).toBe('ran mystep');
  });

  it('reports code 1 when the command cannot be spawned', async () => {
    const r = await runStepAsync(dir, 's', undefined, [join(dir, 'does-not-exist')]).done;
    expect(r.code).toBe(1);
  });

  it('kill() reports code 143 for a long-running step', async () => {
    const j = runStepAsync(dir, 's', undefined, ['sh', '-c', 'sleep 30']);
    j.kill();
    expect((await j.done).code).toBe(143);
  });
});

describe('runStepAsync live tee', () => {
  it('hands each output chunk to onChunk as it arrives', async () => {
    const seen: string[] = [];
    const r = await runStepAsync(process.cwd(), 's', undefined, ['sh', '-c', 'echo one; echo two >&2'], (c) => seen.push(c)).done;
    expect(r.code).toBe(0);
    expect(seen.join('')).toContain('one');
    expect(seen.join('')).toContain('two');
  });
});
