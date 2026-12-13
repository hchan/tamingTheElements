import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Never spawn ideas-stale with --apply: it moves files.
const run = (tool: string, arg: string) =>
  spawnSync('corepack', ['pnpm', 'exec', 'tsx', `tools/ci/${tool}.ts`, arg], { encoding: 'utf8', timeout: 60_000 });

describe.each([
  ['ideas-stale', 'stale in-progress'],
  ['ideas-shipped', 'ideas:shipped'],
])('tools/ci/%s.ts arguments', (tool, reportMarker) => {
  it('rejects an unknown flag with exit 2 before reporting', () => {
    const r = run(tool, '--bogus');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--bogus');
    expect(r.stderr).toContain('usage:');
    expect(r.stdout).not.toContain(reportMarker);
  });

  it('prints usage for --help and exits 0 without the report', () => {
    const r = run(tool, '--help');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('usage:');
    expect(r.stdout).not.toContain(reportMarker);
  });
});
