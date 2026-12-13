import { afterEach, describe, expect, it, vi } from 'vitest';
import { main as flakeMain } from '../../tools/ci/nightly-flake';
import { main as pipelineMain } from '../../tools/ci/commit-pipeline';
import { main as setMain } from '../../tools/ci/e2e-nightly-set';

function captureStderr(): { text: () => string } {
  let out = '';
  vi.spyOn(process.stderr, 'write').mockImplementation((s: string | Uint8Array) => {
    out += String(s);
    return true;
  });
  vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  return { text: () => out };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('unknown flags are rejected with exit 2 and usage', () => {
  it('nightly-flake: a typo of --dry-run never starts the real hunt', async () => {
    const err = captureStderr();
    // An alias in env would otherwise lead to a probe and, if enabled, a real hunt: rejection must come first.
    const code = await flakeMain(['run', '--dry-runn'], { TTE_REMOTE: 'nowhere', TTE_FLAKE_NIGHTLY: '1' });
    expect(code).toBe(2);
    expect(err.text()).toContain('usage: nightly-flake.ts run [--dry-run]');
  });

  it('commit-pipeline: --jsno is rejected', () => {
    const err = captureStderr();
    expect(pipelineMain(['--jsno'])).toBe(2);
    expect(err.text()).toContain('usage: commit-pipeline.ts');
  });

  it('e2e-nightly-set: --jsno is rejected', () => {
    const err = captureStderr();
    expect(setMain(['important', '--jsno'])).toBe(2);
    expect(err.text()).toContain('usage: e2e-nightly-set.ts');
  });
});
