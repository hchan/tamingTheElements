import { flagsFromBits } from '../flags';
import { clockHeld } from '../sim/clock';
import { Cmd, type Command, inputMaskFor, NO_COMMAND } from '../sim/commands';
import type { SimEvent } from '../sim/events';
import { hash } from '../sim/hash';
import { matchWinner, hasEnded } from '../sim/systems/end';
import { SnapshotRing } from '../sim/snapshot';
import { World } from '../sim/state';
import { step } from '../sim/step';
import type { SimWorld } from '../sim/world';
import { AdvantageMeter } from './advantage';
import { batchCheck } from './batch-check';
import { CommandLog } from './command-log';
import { EventSurface } from './event-surface';
import { HashLog } from './hash-log';
import { decodePacket, encodePacket, MAX_INPUTS_PER_PACKET, PacketFlag } from './packet';
import {
  DEFAULT_PAUSE_TIMEOUT_TICKS,
  DEFAULT_PEER_AWAY_TIMEOUT_TICKS,
  DEFAULT_START_TIMEOUT_TICKS,
  DEFAULT_TIMEOUT_TICKS,
  checkOptions,
  newSessionStats,
  type DesyncInfo,
  type LockstepOptions,
  type SessionSnapshot,
  type SessionStats,
  type SessionStatus,
  type UpdateResult,
} from './session-types';
import { TickBuf } from './tick-buf';
import type { Transport } from './transport';

export * from './session-types';

/** Remote inputs further ahead than this many ticks are ignored (bounds memory against a hostile peer). */
const MAX_AHEAD = 2 * MAX_INPUTS_PER_PACKET;
const ADAPT_WINDOW = 50;
const ADAPT_STALLS = 5;

/**
 * Two-player deterministic lockstep over an unreliable, unordered `Transport`.
 *
 * The host calls `update(localCommand)` once per wall 50 Hz tick. The session stamps the command
 * for tick `simTick + inputDelay`, sends every input the peer has not acked (plus recent state
 * hashes) in one packet, and steps the shared world only when both sides' inputs for the current
 * tick are present. Otherwise it reports `waiting` and the world does not move. It never reads a
 * wall clock: timeouts count `update` calls.
 *
 * With `rollbackWindow > 0` a missing remote input is predicted (last remote command repeated) and the sim
 * steps ahead; a differing real input restores the ring snapshot of that tick and re-simulates to the
 * present. Only confirmed ticks (all inputs before them real) are hashed, compared or allowed to end the
 * match (see docs/NETCODE.md).
 */
export class LockstepSession {
  readonly side: 0 | 1;
  readonly stats: SessionStats = newSessionStats();
  /** First hash mismatch found, if any. Once set the session stops stepping. */
  desync: DesyncInfo | undefined;
  /** Winning team, -1 for a draw, null while undecided and after a timeout (who stalled is unknown). */
  winner: number | null = null;
  forfeitReason: 'timeout' | 'conceded' | 'remote-conceded' | undefined;

  private readonly world: SimWorld;
  /** Command bits this match accepts (inputMaskFor its world flags); the rest are dropped on both sides. */
  private readonly inputMask: number;
  /** The tag bits: the input layer sends one per press and the sim swaps on any tick that holds it, so a gap tick never repeats them. */
  private readonly tagBits: number;
  /** Our newest stamped command, and what the newest `update` saw held: a delay raise fills its ticks from both. */
  private stamped: Command = NO_COMMAND;
  private seen: Command = NO_COMMAND;
  /** Our tags stamped on a tick the game clock held (hit-stop, KO slow motion), where the sim never reads them: stamped again. */
  private unreadTags: Command = NO_COMMAND;
  private readonly transport: Transport;
  private readonly match: number;
  private readonly maxDelay: number;
  private readonly adaptive: boolean;
  private readonly hashInterval: number;
  private readonly timeoutTicks: number;
  private readonly startTimeoutTicks: number;
  private readonly pauseTimeoutTicks: number;
  private readonly peerAwayTimeoutTicks: number;
  private readonly tickLimit: number;
  private delay: number;
  private readonly local = new TickBuf<Command>();
  private readonly remote = new TickBuf<Command>();
  /** Next remote tick not yet held contiguously (what we ack). */
  private remoteNeeded = 0;
  /** Next local tick the peer has not acked. */
  private remoteAck = 0;
  /** Highest local tick already put on the wire plus one. */
  private sentUpTo = 0;
  private readonly hashes = new HashLog();
  /** Command pair fed to the sim at each tick, by tick (re-simulation overwrites predicted entries); evidence for a desync report. */
  private readonly cmdLog = new CommandLog();
  private clock = 0;
  private startClock = -1;
  /** Clock of the last update that advanced remoteNeeded (new remote input); a packet without inputs does not count. */
  private lastProgress = 0;
  private peerAway = false;
  private remotePaused = false;
  private hidden = false;
  private stallRun = 0;
  private pauseRun = false;
  private windowStalls = 0;
  private forfeited = false;
  private ended = false;

  // Rollback bookkeeping (unused when rollbackWindow is 0).
  private readonly rbWindow: number;
  private readonly events: EventSurface;
  private readonly adv = new AdvantageMeter();
  /** Newest remote input tick seen plus one (any arrival order); read-only input to `frameAdvantage`. */
  private remoteNewest = 0;
  private readonly batchEvery: number;
  private sinceSend = 0;
  private readonly ring: SnapshotRing | undefined;
  /** Remote command actually fed to the sim at each tick (real or predicted); overwritten by re-simulation. */
  private readonly used = new TickBuf<Command>();
  /** Ticks below this were stepped with real remote inputs only: final, never rolled back. */
  private confirmed = 0;
  /** State hashes of checkpoint ticks reached but not yet confirmed. */
  private readonly specHashes = new Map<number, number>();
  /** The sim reached its end (win or tick limit) on a not yet confirmed timeline. */
  private endPending = false;

  constructor(opts: LockstepOptions) {
    this.world = opts.world;
    const flags = flagsFromBits(opts.world.state.world[World.flags] ?? 0);
    this.inputMask = inputMaskFor(flags);
    // Arcade reads bits 9 and 10 as Cleanse and the elemental ability: held buttons, not tags.
    this.tagBits = Cmd.swap1 | Cmd.swap2 | (flags.rulesetArcade ? 0 : Cmd.swap3 | Cmd.swap4);
    this.side = opts.side;
    this.transport = opts.transport;
    this.match = (opts.match ?? 0) & 0xff;
    this.delay = opts.inputDelay ?? 2;
    this.maxDelay = Math.max(this.delay, opts.maxInputDelay ?? 4);
    this.adaptive = opts.adaptive ?? true;
    this.hashInterval = opts.hashInterval ?? 50;
    this.timeoutTicks = opts.timeoutTicks ?? DEFAULT_TIMEOUT_TICKS;
    this.startTimeoutTicks = opts.startTimeoutTicks ?? opts.timeoutTicks ?? DEFAULT_START_TIMEOUT_TICKS;
    this.pauseTimeoutTicks = opts.pauseTimeoutTicks ?? DEFAULT_PAUSE_TIMEOUT_TICKS;
    this.peerAwayTimeoutTicks = opts.peerAwayTimeoutTicks ?? DEFAULT_PEER_AWAY_TIMEOUT_TICKS;
    this.tickLimit = opts.tickLimit ?? Number.POSITIVE_INFINITY;
    this.rbWindow = opts.rollbackWindow ?? 0;
    this.events = new EventSurface(this.rbWindow);
    this.batchEvery = opts.batchEvery ?? 1;
    checkOptions(this.batchEvery, this.rbWindow, this.delay, this.hashInterval);
    this.ring =
      this.rbWindow > 0 ? new SnapshotRing(this.world.state, this.rbWindow + 2) : undefined;
    for (let i = 0; i < this.delay; i++) this.local.push(NO_COMMAND);
  }

  get simTick(): number {
    return this.world.state.world[World.tick] ?? 0;
  }

  /** Tick the next accepted local command will be stamped for (scripted drivers index by it). */
  get nextStampTick(): number {
    return this.local.length;
  }

  /** Command pair applied by the most recent step, in (side 0, side 1) order. */
  lastCommands: readonly [Command, Command] = [NO_COMMAND, NO_COMMAND];

  /** Commands fed to the sim per tick, `[side 0, side 1]`, in replay order (read-only evidence; the last few may still be predicted under rollback). */
  commandLog(): readonly [readonly number[], readonly number[]] {
    return this.cmdLog.data;
  }

  /** Local state hash recorded at a checkpoint tick, if any. */
  hashAt(tick: number): number | undefined {
    return this.hashes.local.get(tick);
  }

  /** Every confirmed local checkpoint `[tick, hash]` in order (the hashes sent for desync checks), the first 4096 at most. Read-only; for tests. */
  checkpoints(): readonly (readonly [tick: number, hash: number])[] {
    return this.hashes.checkpoints();
  }

  /**
   * Read-only pacing hint: our sim tick minus the peer's estimated sim tick (newest remote input tick minus the delay),
   * averaged over the last 16 updates and rounded to an integer. Includes the one-way latency, so a driver compares it
   * with its own past values (see `FramePacer`). Never affects stepping, inputs or hashes.
   */
  frameAdvantage(): number {
    return this.adv.value();
  }

  get inputDelay(): number {
    return this.delay;
  }

  get status(): SessionStatus {
    if (this.forfeitReason !== undefined) return 'forfeit';
    if (this.desync !== undefined) return 'desync';
    if (this.ended) return 'ended';
    if (this.stallRun > 0) return this.remotePaused ? 'remote-paused' : 'waiting';
    return 'running';
  }

  /** The relay says the peer is disconnected (true) or back (false). Back restarts the normal timeout. Sends nothing. */
  setPeerAway(away: boolean): void {
    if (this.peerAway && !away) this.lastProgress = this.clock;
    this.peerAway = away;
  }

  /** Tab went hidden (or the player paused): tell the peer immediately so it extends its timeout instead of forfeiting us. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.sendPacket();
  }

  /** Concede. The peer is told at once; it also learns by timeout if the packet is lost. */
  forfeit(): void {
    if (this.forfeitReason !== undefined) return;
    this.forfeited = true;
    this.forfeitReason = 'conceded';
    this.winner = 1 - this.side;
    this.sendPacket();
  }

  /**
   * Raises the delay (never lowers it, to keep stamped ticks unique). An added tick holds what the tick before it held and
   * the newest `update` still saw, tags apart: it presses nothing, and does not release a button that is still down.
   */
  raiseInputDelay(to: number): void {
    const target = Math.min(to, this.maxDelay);
    while (this.delay < target) {
      this.delay++;
      this.stamped &= this.seen & ~this.tagBits;
      this.local.push(this.stamped);
      this.stats.delayRaises++;
    }
  }

  /** One wall tick: receive, stamp the local command, step if both inputs are present, check timeout, send. */
  update(localCommand: Command): UpdateResult {
    this.clock++;
    this.stats.updates++;
    if (this.startClock < 0) this.startClock = this.clock;
    this.receiveAll();
    this.adv.sample(this.stats.updates, this.simTick - (this.remoteNewest - this.delay));

    const live = this.forfeitReason === undefined && this.desync === undefined && !this.ended;
    let inputAccepted = false;
    let stepped = false;
    let events: readonly SimEvent[] = [];
    const retracted: SimEvent[] = [];

    if (live) {
      this.seen = localCommand & this.inputMask;
      if (this.local.length <= this.simTick + this.delay) {
        this.stamped = this.seen;
        this.local.push(this.stamped | this.unreadTags);
        this.unreadTags = NO_COMMAND;
        inputAccepted = true;
      }
      if (this.ring !== undefined) {
        const out: SimEvent[] = [];
        this.reconcile(out, retracted);
        const t = this.simTick;
        const mine = this.local.get(t);
        const canStep =
          mine !== undefined &&
          !this.endPending &&
          (this.remote.get(t) !== undefined || t - this.confirmed < this.rbWindow);
        if (canStep) {
          this.stepOne(out, retracted);
          stepped = true;
          this.stallRun = 0;
          this.settle();
        } else if (!this.endPending || this.confirmed < t) {
          this.noteStall();
        }
        events = out;
      } else {
        const t = this.simTick;
        const mine = this.local.get(t);
        const theirs = this.remote.get(t);
        if (mine !== undefined && theirs !== undefined) {
          this.lastCommands = this.side === 0 ? [mine, theirs] : [theirs, mine];
          this.cmdLog.record(t, this.lastCommands);
          this.noteUnreadTags(mine);
          events = step(this.world, this.lastCommands);
          stepped = true;
          this.stallRun = 0;
          this.afterStep();
        } else {
          this.noteStall();
        }
      }
      this.stats.maxLagTicks = Math.max(
        this.stats.maxLagTicks,
        this.clock - this.startClock - this.simTick,
      );
      const base = this.remoteNeeded === 0 ? this.startTimeoutTicks : this.timeoutTicks; // no input yet: the peer may still be loading
      const limit = this.remotePaused ? this.pauseTimeoutTicks : this.peerAway ? Math.max(base, this.peerAwayTimeoutTicks) : base;
      if (this.clock - this.lastProgress > limit && !this.ended) {
        this.forfeitReason = 'timeout';
        this.winner = null;
      }
    }
    this.trim();
    const over = this.ended || this.forfeitReason !== undefined || this.desync !== undefined;
    if (++this.sinceSend >= this.batchEvery || over) this.sendPacket();
    return { status: this.status, stepped, inputAccepted, events, retracted };
  }

  /** Plain-data copy of the bookkeeping for a future rollback layer. */
  captureSnapshot(): SessionSnapshot {
    return {
      simTick: this.simTick,
      inputDelay: this.delay,
      firstTick: Math.min(this.local.first, this.remote.first),
      local: this.local.slice(0, this.local.length),
      remote: this.remote.slice(0, this.remote.length),
      remoteAck: this.remoteAck,
      remoteNeeded: this.remoteNeeded,
      hashes: this.hashes.all(),
    };
  }

  /** Forgets bookkeeping nothing can need again: confirmed/stepped remote inputs, inputs the peer acked, old used commands. */
  private trim(): void {
    const final = this.ring === undefined ? this.simTick : this.confirmed;
    this.remote.dropBelow(final);
    this.local.dropBelow(Math.min(this.remoteAck, final));
    this.used.dropBelow(final - 1);
  }

  private noteStall(): void {
    this.pauseRun = this.remotePaused || (this.stallRun > 0 && this.pauseRun); // a wait that met an announced pause stays the peer's until a step
    if (this.pauseRun) this.stats.pausedStalls++;
    this.stats.stalls++;
    this.stallRun++;
    this.stats.maxStallRun = Math.max(this.stats.maxStallRun, this.stallRun);
    this.windowStalls++;
    if (this.adaptive && this.windowStalls >= ADAPT_STALLS) {
      this.windowStalls = 0;
      this.raiseInputDelay(this.delay + 1);
    }
    if (this.clock % ADAPT_WINDOW === 0) this.windowStalls = 0;
  }

  /**
   * The input delay can carry a tag into a freeze that began after the press, too late for the input layer's own retry.
   * A repeat the sim has no use for is refused by the tag cooldown.
   */
  private noteUnreadTags(mine: Command): void {
    if ((mine & this.tagBits) !== 0 && clockHeld(this.world.state)) this.unreadTags |= mine & this.tagBits;
  }

  /** Steps one tick, predicting the remote command if it is missing; surfaces the events once. */
  private stepOne(out: SimEvent[], retracted: SimEvent[]): boolean {
    const ring = this.ring as SnapshotRing;
    const t = this.simTick;
    const real = this.remote.get(t);
    const theirs = real ?? this.used.get(t - 1) ?? NO_COMMAND;
    if (real === undefined) this.stats.predictedSteps++;
    this.used.set(t, theirs);
    const mine = this.local.get(t) as Command;
    ring.push(this.world.state, t);
    this.lastCommands = this.side === 0 ? [mine, theirs] : [theirs, mine];
    this.cmdLog.record(t, this.lastCommands);
    this.noteUnreadTags(mine);
    const evs = step(this.world, this.lastCommands);
    this.events.surface(t, evs, out, retracted);
    const now = this.simTick;
    this.endPending = hasEnded(this.world.state) || now >= this.tickLimit;
    if (this.endPending || now % this.hashInterval === 0)
      this.specHashes.set(now, hash(this.world.state));
    return this.endPending;
  }

  /** Compares arrived real inputs with what was predicted; on the first difference rewinds and re-simulates. */
  private reconcile(out: SimEvent[], retracted: SimEvent[]): void {
    const ring = this.ring as SnapshotRing;
    const target = this.simTick;
    let bad = -1;
    for (let t = this.confirmed; t < target; t++) {
      const r = this.remote.get(t);
      if (r !== undefined && r !== this.used.get(t)) {
        bad = t;
        break;
      }
    }
    if (bad >= 0 && !ring.restoreTick(this.world.state, bad)) {
      // Cannot happen while the ring holds window + 2 snapshots; fail loudly instead of drifting to a later hash mismatch.
      if (this.desync === undefined || bad < this.desync.tick) this.desync = { tick: bad, local: 0, remote: 0, check: 'restore' };
    } else if (bad >= 0) {
      this.stats.rollbacks++;
      this.stats.maxRollbackDepth = Math.max(this.stats.maxRollbackDepth, target - bad);
      for (const k of this.specHashes.keys()) if (k > bad) this.specHashes.delete(k);
      this.endPending = false;
      while (this.simTick < target) {
        const ended = this.stepOne(out, retracted);
        this.stats.resimTicks++;
        if (ended) break;
      }
      // Ticks the corrected timeline no longer reaches produced events that must be withdrawn.
      for (let t = this.simTick; t < target; t++) {
        const gone = this.events.get(t);
        if (gone !== undefined) for (const e of gone) retracted.push(e);
        this.events.release(t);
      }
    }
    this.settle();
  }

  /** Advances the confirmed frontier, commits the hashes it covers and finalises a confirmed match end. */
  private settle(): void {
    const now = this.simTick;
    while (this.confirmed < now && this.remote.get(this.confirmed) !== undefined) {
      this.events.release(this.confirmed);
      this.confirmed++;
    }
    for (const [tick, h] of this.specHashes) {
      if (tick > this.confirmed) continue;
      this.specHashes.delete(tick);
      this.recordHash(tick, h);
    }
    if (this.endPending && this.confirmed >= now && !this.ended) {
      this.ended = true;
      this.winner = hasEnded(this.world.state) ? matchWinner(this.world.state) : null;
    }
  }

  private afterStep(): void {
    if (this.clock % ADAPT_WINDOW === 0) this.windowStalls = 0;
    const t = this.simTick;
    if (hasEnded(this.world.state) || t >= this.tickLimit) {
      this.ended = true;
      this.winner = hasEnded(this.world.state) ? matchWinner(this.world.state) : null;
      this.recordHash(t);
    } else if (t % this.hashInterval === 0) {
      this.recordHash(t);
    }
  }

  private recordHash(tick: number, h: number = hash(this.world.state)): void {
    if (!this.hashes.add(tick, h)) return;
    this.compare(tick);
    this.hashes.trim();
  }

  private compare(tick: number): void {
    const l = this.hashes.local.get(tick);
    const r = this.hashes.remote.get(tick);
    if (l === undefined || r === undefined || l === r) return;
    // A batch-* cause is the first evidence of a broken peer; a later hash mismatch must not overwrite it.
    if (this.desync?.check?.startsWith('batch-') === true) return;
    if (this.desync === undefined || tick < this.desync.tick)
      this.desync = { tick, local: l, remote: r, check: 'hash' };
  }

  private receiveAll(): void {
    for (let raw = this.transport.receive(); raw !== undefined; raw = this.transport.receive()) {
      const p = decodePacket(raw);
      if (p === undefined) {
        this.stats.packetsMalformed++;
        continue;
      }
      if (p.match !== this.match) {
        this.stats.packetsStale++;
        continue;
      }
      this.stats.packetsReceived++;
      const paused = (p.flags & PacketFlag.paused) !== 0;
      if (this.remotePaused && !paused) this.lastProgress = this.clock; // resumed: a full normal timeout to resend
      this.remotePaused = paused;
      if ((p.flags & PacketFlag.forfeit) !== 0 && this.forfeitReason === undefined && !this.ended) {
        this.forfeitReason = 'remote-conceded';
        this.winner = this.side;
      }
      if (this.desync === undefined && !this.ended && this.forfeitReason === undefined) {
        const check = batchCheck(p, this.sentUpTo, this.remoteNeeded, this.local.length);
        if (check !== undefined) {
          this.desync = { tick: this.simTick, local: 0, remote: 0, check };
          continue;
        }
      }
      this.remoteAck = Math.min(Math.max(this.remoteAck, p.ack), this.local.length);
      const now = this.ring === undefined ? this.simTick : this.confirmed;
      p.inputs.forEach((cmd, i) => {
        const tick = p.firstTick + i;
        if (tick + 1 > this.remoteNewest && tick < this.remoteNewest + MAX_AHEAD) this.remoteNewest = tick + 1;
        if (tick < now || tick >= now + MAX_AHEAD || this.remote.get(tick) !== undefined) return;
        this.remote.set(tick, cmd & this.inputMask);
      });
      const before = this.remoteNeeded;
      while (this.remote.get(this.remoteNeeded) !== undefined) this.remoteNeeded++;
      if (this.remoteNeeded > before) this.lastProgress = this.clock;
      for (const h of p.hashes) {
        if (h.tick < this.hashes.floor) continue;
        if (!this.hashes.remote.has(h.tick)) this.hashes.remote.set(h.tick, h.hash);
        this.compare(h.tick);
      }
    }
  }

  private sendPacket(): void {
    // After a batch-* desync the peer is broken: go silent so it times out in about 5 s and the relay sees the disagreement.
    if (this.desync?.check?.startsWith('batch-') === true) return;
    this.sinceSend = 0;
    const first = Math.min(this.remoteAck, this.local.length);
    const inputs = this.local.slice(first, first + MAX_INPUTS_PER_PACKET);
    this.stats.resentInputs += Math.max(0, Math.min(this.sentUpTo, first + inputs.length) - first);
    this.sentUpTo = Math.max(this.sentUpTo, first + inputs.length);
    const hashes = this.hashes.recent();
    const flags = (this.hidden ? PacketFlag.paused : 0) | (this.forfeited ? PacketFlag.forfeit : 0);
    this.transport.send(
      encodePacket({
        match: this.match,
        flags,
        ack: this.remoteNeeded,
        firstTick: first,
        inputs,
        hashes,
      }),
    );
    this.stats.packetsSent++;
  }
}

