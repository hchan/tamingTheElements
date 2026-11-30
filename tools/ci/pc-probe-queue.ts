/** pc:probe's view of the e2e router queue (the PC job server's cpu lanes): "busy (N queued, holder X)" versus idle. */
export type LaneItems = { running?: { owner?: unknown }[]; queued?: unknown[] };
export type QueueStatus = Record<string, LaneItems | undefined>;

const CPU_LANES = ['cpu-short', 'cpu-full'];

/** One redacted clause for the probe line; empty when the status has no cpu lanes. */
export function formatQueue(lanes: QueueStatus | undefined): string {
  if (!lanes) return '';
  let queued = 0;
  let known = false;
  const holders: string[] = [];
  for (const n of CPU_LANES) {
    const l = lanes[n];
    if (!l) continue;
    known = true;
    queued += l.queued?.length ?? 0;
    for (const r of l.running ?? []) holders.push(typeof r.owner === 'string' && r.owner ? r.owner : '?');
  }
  if (!known) return '';
  if (holders.length === 0 && queued === 0) return 'router queue idle';
  return `router queue busy (${String(queued)} queued, holder ${holders.length ? holders.join('+') : 'none'})`;
}

/** Best effort: undefined when the queue cannot be read (the probe line then stays as it was). */
export async function readQueue(client: { laneStatus(): Promise<QueueStatus> } | undefined): Promise<QueueStatus | undefined> {
  if (!client) return undefined;
  try {
    return await client.laneStatus();
  } catch {
    return undefined;
  }
}
