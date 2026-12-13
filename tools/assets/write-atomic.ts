// Crash-safe file write for the asset tools: bytes go to `<path>.tmp` in the same directory, then renameSync swaps it in, so a crash or ENOSPC
// never leaves a truncated target. The temp file is removed when the write or the rename fails.
import * as nodeFs from 'node:fs';

export type AtomicFs = Pick<typeof nodeFs, 'writeFileSync' | 'renameSync' | 'rmSync'>;

export function writeAtomic(path: string, bytes: Uint8Array | string, fs: AtomicFs = nodeFs): void {
  const tmp = `${path}.tmp`;
  try {
    fs.writeFileSync(tmp, bytes);
    fs.renameSync(tmp, path);
  } catch (e) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {
      // the original failure is the one worth reporting
    }
    throw e;
  }
}
