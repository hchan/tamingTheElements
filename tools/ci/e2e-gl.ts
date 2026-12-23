/** Chromium GL launch args for e2e. Default is SwiftShader (CPU). TTE_E2E_GL=gpu opts into hardware ANGLE (ideas/brainstorm/e2e-gpu-gl-ab-1222.md). */
type Env = Readonly<Record<string, string | undefined>>;
export const SWIFTSHADER_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
/** Hardware ANGLE; the backend is gl (mesa d3d12 under WSLg) first, vulkan as the second try. */
export const gpuArgs = (backend: 'gl' | 'vulkan' = 'gl'): string[] => ['--use-gl=angle', `--use-angle=${backend}`, '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
export function glLaunchArgs(env: Env): string[] {
  if (env['TTE_E2E_GL'] !== 'gpu') return SWIFTSHADER_ARGS;
  return gpuArgs(env['TTE_E2E_GL_ANGLE'] === 'vulkan' ? 'vulkan' : 'gl');
}
/** Env that reaches the PC job (it is part of the job key, so gpu and default runs never dedupe). Empty by default. */
export const glJobEnv = (env: Env): Record<string, string> => ({
  ...(env['TTE_E2E_GL'] === 'gpu' ? { TTE_E2E_GL: 'gpu', ...(env['TTE_E2E_GL_ANGLE'] === 'vulkan' ? { TTE_E2E_GL_ANGLE: 'vulkan' } : {}) } : {}),
  // HTTP/2 over a throwaway self-signed cert (tools/ci/e2e-server.ts); part of the job key too.
  ...(env['TTE_E2E_HTTP2'] === '1' ? { TTE_E2E_HTTP2: '1' } : {}),
});
