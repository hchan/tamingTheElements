import { execFileSync } from 'node:child_process';
import { AMBIENT_GIT_VARS } from '../../tools/ci/pc-snapshot';
import { stripAmbientGitEnv } from './git-env';

// Vitest setup for the repo project; see git-env.ts for why.
function realOrigin(): string | undefined {
  try {
    const env = { ...process.env };
    for (const k of AMBIENT_GIT_VARS) Reflect.deleteProperty(env, k);
    const url = execFileSync('git', ['remote', 'get-url', 'origin'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return url || undefined;
  } catch {
    return undefined;
  }
}

stripAmbientGitEnv(process.env, realOrigin());
