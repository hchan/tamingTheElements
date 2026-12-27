import type { Command } from '../sim/commands';
import type { SimEvent } from '../sim/events';
import type { SimWorld } from '../sim/world';
import type { HashEntry } from './packet';
import type { Transport } from './transport';

export type SessionStatus =
  'running' | 'waiting' | 'remote-paused' | 'ended' | 'desync' | 'forfeit';

export interface LockstepOptions {
  /** The shared world; both peers build it from the same MatchSetup. */
  readonly world: SimWorld;
  /** Which command slot this peer owns. */
  readonly side: 0 | 1;
  readonly transport: Transport;
  /** Match number on this link (default 0); packets carrying another number are dropped (a rematch uses the next one). */
  readonly match?: number;
  /** Initial input delay in ticks (default 2). */
  readonly inputDelay?: number;
  /** Upper bound for adaptive delay (default 4). */
  readonly maxInputDelay?: number;
  /** Raise the delay by one when stalls pile up (default true). */
  readonly adaptive?: boolean;
  /** Exchange a state hash every N ticks (default 50). */
  readonly hashInterval?: number;
  /** Update calls without new remote input before the remote is forfeited (default 250 = 5 s at 50 Hz). */
  readonly timeoutTicks?: number;
  /** Same, until the remote's first input arrives: it may still be loading (default `timeoutTicks` when given, else 1500 = 30 s). */
  readonly startTimeoutTicks?: number;
  /** Same, while the remote has announced it is paused or hidden (default 1500 = 30 s). */
  readonly pauseTimeoutTicks?: number;
  /** Same, while the relay reports the peer disconnected (default 750; see DEFAULT_PEER_AWAY_TIMEOUT_TICKS). */
  readonly peerAwayTimeoutTicks?: number;
  /** Stop (as `ended`, no winner) when the sim reaches this tick: the match time limit. */
  readonly tickLimit?: number;
  /**
   * Opt-in rollback: when a remote input is missing, predict it (repeat the last remote command) and step ahead
   * by up to this many ticks; when the real input differs, restore the snapshot and re-simulate. 0 or absent keeps
   * plain lockstep (default). Beyond the window the session stalls as lockstep does.
   */
  readonly rollbackWindow?: number;
  /**
   * Send a packet every N updates instead of every update (default 1, as today). Fewer, fuller packets cut billed relay messages
   * (docs/ONLINE-PROTOCOL.md section 9); each packet still carries every unacked input, so nothing is lost, only up to N-1
   * updates later. `setHidden` and `forfeit` send at once, and so does the update that ends the match or the link.
   */
  readonly batchEvery?: number;
}

export interface UpdateResult {
  readonly status: SessionStatus;
  /** True when the shared sim advanced one tick during this update. */
  readonly stepped: boolean;
  /** True when the local command was stamped for a future tick (false while stalled ahead). */
  readonly inputAccepted: boolean;
  /**
   * Events to show. With rollback each stable id (tick, sourceId, kind, seq) is surfaced once: re-simulation
   * re-emits only events that are new or whose payload changed (a correction).
   */
  readonly events: readonly SimEvent[];
  /** Rollback only: events shown earlier that the corrected timeline no longer produces. */
  readonly retracted: readonly SimEvent[];
}

export interface DesyncInfo {
  /** First checkpoint tick at which the two hashes differ; for 'restore' and batch-* checks, the sim tick at detection. */
  readonly tick: number;
  readonly local: number;
  readonly remote: number;
  /** What detected it (absent on old callers): checkpoint hash, rollback restore, or an impossible batch. */
  readonly check?: 'hash' | 'restore' | 'batch-ack' | 'batch-first' | 'batch-ahead';
}

export interface SessionStats {
  updates: number;
  /** Updates that could not step because a remote input was missing. */
  stalls: number;
  /** The part of `stalls` waited out for a pause the peer announced (and its tail); not the link's fault. Never sent. */
  pausedStalls: number;
  maxStallRun: number;
  packetsSent: number;
  packetsReceived: number;
  packetsMalformed: number;
  packetsStale: number;
  /** Inputs put on the wire again after an earlier send (loss recovery). */
  resentInputs: number;
  /** Worst gap between update calls (wall ticks) and sim ticks done; bounds latency lockstep absorbed with no rollback. */
  maxLagTicks: number;
  delayRaises: number;
  /** Rollback: steps taken with a predicted remote input. */
  predictedSteps: number;
  /** Rollback: restore-and-resimulate runs, and the ticks they replayed. */
  rollbacks: number;
  resimTicks: number;
  maxRollbackDepth: number;
}

/** Plain-data copy of the session bookkeeping; pairs with a world `SnapshotRing` entry for rollback. */
export interface SessionSnapshot {
  readonly simTick: number;
  readonly inputDelay: number;
  /** Tick of index 0 in `local` and `remote` (older entries are dropped once the peer acked them and they are final). */
  readonly firstTick: number;
  readonly local: readonly Command[];
  readonly remote: readonly (Command | undefined)[];
  readonly remoteAck: number;
  readonly remoteNeeded: number;
  readonly hashes: readonly HashEntry[];
}

/** Default update calls without new remote input before the remote is forfeited (250 = 5 s at 50 Hz). */
export const DEFAULT_TIMEOUT_TICKS = 250;
/** Default until the remote's first input arrives (1500 = 30 s): the first player to finish loading must not end the match for the other. */
export const DEFAULT_START_TIMEOUT_TICKS = 1500;
/** Default, while the remote has announced it is paused or hidden (1500 = 30 s). */
export const DEFAULT_PAUSE_TIMEOUT_TICKS = 1500;
/**
 * Default, while the relay says the peer is disconnected (750 = 15 s at 50 Hz). [estimate] The relay's 10 s disconnect grace is the
 * contract (the relay's PEER_STATUS gone normally arrives first); this is a backstop of that grace plus one normal timeout as margin.
 * Tests import it and pin it above the grace.
 */
export const DEFAULT_PEER_AWAY_TIMEOUT_TICKS = 750;

export function newSessionStats(): SessionStats {
  return {
    updates: 0,
    stalls: 0,
    pausedStalls: 0,
    maxStallRun: 0,
    packetsSent: 0,
    packetsReceived: 0,
    packetsMalformed: 0,
    packetsStale: 0,
    resentInputs: 0,
    maxLagTicks: 0,
    delayRaises: 0,
    predictedSteps: 0,
    rollbacks: 0,
    resimTicks: 0,
    maxRollbackDepth: 0,
  };
}

/** Throws a RangeError for an invalid option, checking in the order the session always has. */
export function checkOptions(batchEvery: number, rbWindow: number, delay: number, hashInterval: number): void {
  if (!Number.isInteger(batchEvery) || batchEvery < 1)
    throw new RangeError('batchEvery must be an integer >= 1');
  if (!Number.isInteger(rbWindow) || rbWindow < 0)
    throw new RangeError('rollbackWindow must be an integer >= 0');
  if (!Number.isInteger(delay) || delay < 0)
    throw new RangeError('inputDelay must be an integer >= 0');
  if (!Number.isInteger(hashInterval) || hashInterval < 1)
    throw new RangeError('hashInterval must be >= 1');
}
