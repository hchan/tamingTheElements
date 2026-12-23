import { describe, expect, it } from 'vitest';
import { glJobEnv, glLaunchArgs } from '../../tools/ci/e2e-gl';
import { buildSpec, parseArgs } from '../../tools/ci/e2e-route';
import { jobKey } from '../../tools/ci/pc-job';

// idea e2e-gpu-gl-ab-1222: TTE_E2E_GL=gpu is opt-in hardware ANGLE; the default stays SwiftShader.
const src = { sha: 'a'.repeat(40), bytes: 0, tree: 'tree-1' };
const key = (env: Record<string, string | undefined>): string => {
  const p = parseArgs(['run', 'a.spec.ts']);
  const jobEnv = glJobEnv(env);
  const spec = buildSpec(Object.keys(jobEnv).length > 0 ? { ...p, jobEnv } : p, 'i-1', 'short', src);
  return jobKey(spec, spec.command.join(' '), 1);
};
describe('TTE_E2E_GL', () => {
  it('default args are SwiftShader', () => {
    const swift = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
    expect(glLaunchArgs({})).toEqual(swift);
    expect(glLaunchArgs({ TTE_E2E_GL: 'swiftshader' })).toEqual(swift);
    expect(glJobEnv({})).toEqual({});
  });
  it('gpu args use hardware ANGLE (gl first, vulkan on request) and no SwiftShader', () => {
    expect(glLaunchArgs({ TTE_E2E_GL: 'gpu' })).toEqual(['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']);
    expect(glLaunchArgs({ TTE_E2E_GL: 'gpu', TTE_E2E_GL_ANGLE: 'vulkan' })).toContain('--use-angle=vulkan');
    expect(glLaunchArgs({ TTE_E2E_GL: 'gpu' }).join(' ')).not.toContain('swiftshader');
  });
  it('the variable reaches the job env and changes the job key only when set', () => {
    expect(glJobEnv({ TTE_E2E_GL: 'gpu' })).toEqual({ TTE_E2E_GL: 'gpu' });
    expect(key({})).toBe(key({}));
    expect(key({ TTE_E2E_GL: 'gpu' })).not.toBe(key({}));
    const p = parseArgs(['run', 'a.spec.ts']);
    expect(buildSpec({ ...p, jobEnv: glJobEnv({ TTE_E2E_GL: 'gpu' }) }, 'i-1', 'short', src).env['TTE_E2E_GL']).toBe('gpu');
    expect(buildSpec(p, 'i-1', 'short', src).env['TTE_E2E_GL']).toBeUndefined();
  });
});
