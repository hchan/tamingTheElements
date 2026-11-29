import { NO_COMMAND, ReplayAgent, rleDecode, type Command, type ReplayFile } from '../../core';

/** Which recorded side a ghost replays. */
export type GhostSide = 'p1' | 'p2';

/**
 * Per-tick command source for a ghost opponent: replays one side's recorded commands exactly,
 * then returns NO_COMMAND (idle) once the recording ends.
 */
export interface GhostSource {
  readonly length: number;
  commandAt(tick: number): Command;
}

export function ghostSource(replay: ReplayFile, side: GhostSide): GhostSource {
  const inputs = rleDecode(replay.inputs[side === 'p1' ? 0 : 1]);
  return {
    length: inputs.length,
    commandAt: (tick) => inputs[tick] ?? NO_COMMAND,
  };
}

/** The same stream as an Agent, for the existing agent runner. */
export function ghostAgent(replay: ReplayFile, side: GhostSide): ReplayAgent {
  return new ReplayAgent(rleDecode(replay.inputs[side === 'p1' ? 0 : 1]), `ghost-${side}`);
}
