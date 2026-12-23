/** Env that reaches the PC e2e job (idea e2e-route-env-passthrough-1222). The job env is part of the job key (jobKey in pc-job.ts), so runs with different TTE_E2E_* values never dedupe into one job. */
import { glJobEnv } from './e2e-gl';
type Env = Readonly<Record<string, string | undefined>>;

/** Only TTE_E2E_<NAME> is forwarded (never SHOT_DIR: it is a Mac path; the job gets its own PC shot dir). */
export const PASS_ENV_RE = /^TTE_E2E_[A-Z0-9_]+$/;
/** Router, queue and PC-side controls that also match the pattern: they steer the router on the Mac and must not reach or key the job. */
export const ROUTER_ENV_RE = /^TTE_E2E_(FALLBACK|FRESH|LOCAL|HOLD_FRONT|NO_HOLD_FOR_FULL|PC_ONLY|RED_INBOX|RETRIES|RETRY_89(_SEC|_WAIT_SEC)?|SHORT_BUSY_WAIT_SEC|VIA_QUEUE|WORKERS|SERVER_[A-Z0-9_]+|GL|GL_ANGLE)$/;
/** Values are short and shell-inert; anything else is dropped rather than quoted. */
export const SAFE_VALUE_RE = /^[A-Za-z0-9_.,:/+-]{1,200}$/;

export function passthroughEnv(env: Env): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of Object.keys(env).sort()) {
    const v = env[name];
    if (v === undefined || !PASS_ENV_RE.test(name) || ROUTER_ENV_RE.test(name) || !SAFE_VALUE_RE.test(v)) continue;
    out[name] = v;
  }
  return out;
}

/** Everything the caller's env contributes to the job env: the GL mode plus the allowlisted TTE_E2E_* spec switches. */
export const callerJobEnv = (env: Env): Record<string, string> => ({ ...passthroughEnv(env), ...glJobEnv(env) });

export interface JobEnvParts { lane: string; flake: boolean; retries?: number; workers: number; shotDir?: string; shotTag?: string; fresh?: string; extra?: Record<string, string> }
/** The full env of an e2e job spec; caller extras go first so the router's own settings win. */
export function e2eJobEnv(a: JobEnvParts): Record<string, string> {
  return {
    ...(a.extra ?? {}),
    ...((a.lane === 'short' || a.lane === 'full') && !a.flake ? { TTE_E2E_RETRIES: String(a.retries ?? 1) } : {}),
    ...(!a.flake ? { TTE_E2E_WORKERS: String(a.workers) } : {}),
    ...(a.shotDir ? { SHOT_DIR: a.shotDir } : {}),
    ...(a.shotTag ? { SHOT_TAG: a.shotTag } : {}),
    ...(a.fresh ? { TTE_E2E_FRESH: a.fresh } : {}),
  };
}
