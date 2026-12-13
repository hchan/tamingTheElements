import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../', import.meta.url).pathname;
const run = (cmd: string, args: string[]) =>
  spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', timeout: 60_000 });
const TSX = ROOT + 'node_modules/.bin/tsx';

describe('trap-ablation arg checks', () => {
  it('trapstats exits 2 with usage when the output path is missing', () => {
    const r = run(TSX, ['tools/sim/trap-ablation/trapstats.mts', '1', '3']);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/i);
    expect(r.stderr).not.toMatch(/\n\s+at /);
  });

  it('trapstats exits 2 when the output path looks like a flag', () => {
    const r = run(TSX, ['tools/sim/trap-ablation/trapstats.mts', '1', '3', '--json']);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/i);
  });

  it('report.mjs exits 2 with usage for a nonexistent file', () => {
    const r = run('node', ['tools/sim/trap-ablation/report.mjs', '.scratch/does-not-exist.json']);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/i);
    expect(r.stderr).not.toMatch(/\n\s+at /);
  });

  it('report.mjs exits 2 with usage when no file is given', () => {
    const r = run('node', ['tools/sim/trap-ablation/report.mjs']);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/i);
  });
});
