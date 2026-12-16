import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRACE_PATH } from '../../tools/gen/gen-frame-trace';

const run = (arg: string) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/gen/gen-frame-trace.ts', arg], { encoding: 'utf8', timeout: 180_000 });

describe('gen-frame-trace argv', () => {
  it('rejects an unknown arg with exit 2 and leaves the trace untouched', () => {
    const before = readFileSync(TRACE_PATH);
    const mtime = statSync(TRACE_PATH).mtimeMs;
    const r = run('--bogus');
    expect(r.status).toBe(2);
    expect(readFileSync(TRACE_PATH).equals(before)).toBe(true);
    expect(statSync(TRACE_PATH).mtimeMs).toBe(mtime);
  });

  it('--help exits 0 without writing', () => {
    const mtime = statSync(TRACE_PATH).mtimeMs;
    expect(run('--help').status).toBe(0);
    expect(statSync(TRACE_PATH).mtimeMs).toBe(mtime);
  });
});
