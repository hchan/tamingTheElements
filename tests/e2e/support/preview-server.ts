import { spawn, spawnSync } from 'node:child_process';
import { raceChildExit } from './child-exit';
import { freePort } from './free-port';
import { waitUp } from './wait-up';

export interface PreviewServer {
  origin: string;
  stop: () => void;
}

/** Message for a failed `vite build` spawn: includes the spawn error and the kill signal, not just the status. */
export function describeBuildFailure(r: { status: number | null; signal?: NodeJS.Signals | null; error?: Error | undefined }): string {
  const parts = [`status ${String(r.status)}`];
  if (r.signal) parts.push(`signal ${r.signal}`);
  if (r.error) parts.push(`error: ${r.error.message}`);
  return `vite build failed (${parts.join(', ')})`;
}

/**
 * Builds the bundle into `outDir` (test mode) and serves it with `vite preview`; fails fast if the preview exits early.
 * `env` is passed to the build only (e.g. VITE_ONLINE_URL).
 */
export async function startPreview(outDir: string, env?: NodeJS.ProcessEnv): Promise<PreviewServer> {
  const build = spawnSync('corepack', ['pnpm', 'exec', 'vite', 'build', '--mode', 'test', '--outDir', outDir, '--emptyOutDir'], {
    ...(env ? { env } : {}),
    stdio: 'inherit',
  });
  if (build.status !== 0) throw new Error(describeBuildFailure(build));
  const port = await freePort();
  // Spawn vite itself (not corepack/pnpm), so stop() hits the server and no wrapper keeps the port.
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', outDir, '--port', String(port), '--strictPort'], { stdio: 'inherit' });
  const origin = `http://localhost:${String(port)}`;
  const stop = (): void => {
    child.kill('SIGTERM');
  };
  try {
    await raceChildExit(child, waitUp(origin), 'vite preview');
  } catch (e) {
    stop();
    throw e;
  }
  return { origin, stop };
}
