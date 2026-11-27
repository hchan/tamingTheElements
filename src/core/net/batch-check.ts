import { BATCH_AHEAD_SLACK } from './limits';

/**
 * Order-independent impossibilities (an honest peer, even with loss, duplication or reorder, never sends these).
 * Returns the desync cause for a packet header, or undefined when it is plausible.
 */
export function batchCheck(
  p: { readonly ack: number; readonly firstTick: number; readonly inputs: readonly unknown[] },
  sentUpTo: number,
  remoteNeeded: number,
  localLength: number,
): 'batch-ack' | 'batch-first' | 'batch-ahead' | undefined {
  return p.ack > sentUpTo
    ? 'batch-ack'
    : p.firstTick > remoteNeeded
      ? 'batch-first'
      : p.firstTick + p.inputs.length > localLength + BATCH_AHEAD_SLACK
        ? 'batch-ahead'
        : undefined;
}
