// First line of coord:tick while the PC gate is frozen (red on main): failing test, job id, sha relation, merge rule. Pure; the caller reads the status file.
export interface FreezeInput {
  state?: string | null;
  freeze?: { on?: boolean; reason?: string } | null;
  failed?: string[] | null;
  sha?: string | null;
  jobId?: string | null;
  rawId?: string | null;
}

/** One line when the gate is frozen, else null. mainSha null = unknown (reported as such, never claimed current). */
export function freezeFirstLine(st: FreezeInput | null, mainSha: string | null): string | null {
  if (!st || !st.freeze?.on) return null;
  const test = st.failed && st.failed.length > 0 ? st.failed[0] : 'unknown test';
  const job = st.jobId ?? st.rawId ?? 'unknown';
  const sha = st.sha ?? null;
  const where = !sha || !mainSha ? 'sha unknown' : sha === mainSha ? `ran on current main ${sha.slice(0, 7)}` : `STALE: ran on ${sha.slice(0, 7)}, main is ${mainSha.slice(0, 7)}`;
  return `FREEZE pc-gate red: ${test} | job ${job} | ${where} | only --fix rows merge`;
}
