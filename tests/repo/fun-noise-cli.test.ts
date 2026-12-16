import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

describe('tools/ci/fun-noise.ts arguments', () => {
  it('rejects an unknown flag with exit 2 and a one-line message', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/fun-noise.ts', '--bogus'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('--bogus');
    expect(r.stderr).not.toContain('TypeError');
    expect(r.stderr).not.toContain('ERR_PARSE_ARGS');
  });
});
