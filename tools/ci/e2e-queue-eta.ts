/** Queue position and ETA line for a waiting PC e2e job (pure, unit tested). */

/** Assumed average PC job length in seconds. An estimate: the queue client has no duration data. */
export const EST_JOB_SEC = 300;

/** One stderr line (no newline): jobs ahead, our position, waited vs limit, and an ETA labelled estimate. */
export function formatQueueWait(rawId: string, ahead: number, waitedSec: number, maxWaitSec: number, perJobSec: number = EST_JOB_SEC): string {
  const etaMin = Math.ceil((ahead * perJobSec) / 60);
  return `PC queue: ${String(ahead)} job(s) ahead of ${rawId} (position ${String(ahead + 1)}), waited ${String(waitedSec)} s of ${String(maxWaitSec)} s, ETA about ${String(etaMin)} min (estimate, ${String(perJobSec)} s per job assumed)`;
}
