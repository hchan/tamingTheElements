import type { ReplayFile } from '@core/menu-index';
import type { DesyncReport } from '../net/desync-report';
import { downloadText } from '../platform/object-url';

export function replayFilename(r: ReplayFile): string {
  return `tte-${String(r.header.seed)}-${String(r.header.tickCount)}.replay.json`;
}

const saving = new WeakMap<ReplayFile, Promise<void>>();

async function saveReplay(r: ReplayFile): Promise<void> {
  const { serializeReplay } = await import('@core/lazy-index');
  downloadText(replayFilename(r), serializeReplay(r));
}

/**
 * Saves the replay as a JSON file through a temporary object URL (local only, nothing is uploaded).
 * A press while the same replay is still being prepared joins that download instead of starting another.
 */
export function downloadReplay(r: ReplayFile): Promise<void> {
  let run = saving.get(r);
  if (!run) {
    run = saveReplay(r).finally(() => saving.delete(r));
    saving.set(r, run);
  }
  return run;
}

/** Saves the report as a JSON file through a temporary object URL (local only, nothing is uploaded). */
export function downloadReport(r: DesyncReport): void {
  downloadText(`tte-desync-${String(r.setup.seed)}-side${String(r.side)}.json`, JSON.stringify(r));
}
