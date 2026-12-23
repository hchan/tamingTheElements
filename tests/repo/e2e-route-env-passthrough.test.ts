import { describe, expect, it } from 'vitest';
import { callerJobEnv, passthroughEnv } from '../../tools/ci/e2e-route-env';
import { buildSpec, parseArgs } from '../../tools/ci/e2e-route';
import { jobKey } from '../../tools/ci/pc-job';

// idea e2e-route-env-passthrough-1222: TTE_E2E_* switches that pick a rotated spec's cases must reach the PC job and its key.
const src = { sha: 'a'.repeat(40), bytes: 0, tree: 'tree-1' };
const spec = (env: Record<string, string | undefined>) => {
  const p = parseArgs(['run', 'a.spec.ts']);
  return buildSpec({ ...p, jobEnv: callerJobEnv(env) }, 'i-1', 'full', src);
};
const key = (env: Record<string, string | undefined>): string => {
  const s = spec(env);
  return jobKey(s, s.command.join(' '), 1);
};

describe('e2e router env passthrough', () => {
  it('forwards allowlisted TTE_E2E_* vars into the job env', () => {
    const s = spec({ TTE_E2E_FLOOR_FULL: '1', TTE_E2E_COMBO_FULL: '1' });
    expect(s.env['TTE_E2E_FLOOR_FULL']).toBe('1');
    expect(s.env['TTE_E2E_COMBO_FULL']).toBe('1');
  });
  it('never forwards other vars, router controls, odd values or the Mac SHOT_DIR', () => {
    const out = passthroughEnv({ HOME: '/h', USER: 'u', TTE_JOBS_TOKEN: 's', SHOT_DIR: '/mac/shots', TTE_E2E_LOCAL: '1', TTE_E2E_VIA_QUEUE: '0', TTE_E2E_WORKERS: '3', TTE_E2E_BAD: '$(x)', TTE_E2E_lower: '1', TTE_E2E_OK_1: 'a-b' });
    expect(out).toEqual({ TTE_E2E_OK_1: 'a-b' });
  });
  it('different TTE_E2E_* values give different job keys; the same values the same key', () => {
    expect(key({ TTE_E2E_FLOOR_FULL: '1' })).not.toBe(key({}));
    expect(key({ TTE_E2E_FLOOR_FULL: '1' })).not.toBe(key({ TTE_E2E_FLOOR_FULL: '2' }));
    expect(key({ TTE_E2E_FLOOR_FULL: '1' })).toBe(key({ TTE_E2E_FLOOR_FULL: '1', HOME: '/x' }));
  });
});
