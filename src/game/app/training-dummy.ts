import { type Agent, type AgentState, type ObservationView, stateNumber, stateRecord } from '../../core';
import { Cmd, type Command, NO_COMMAND } from '../../core';

/** What the practice foe does. `playback` replays the clip loaded with `loadClip` on a loop. */
export const DUMMY_MODES = ['stand', 'guard', 'guardAfterHit', 'counter', 'dashAway', 'playback'] as const;
export type DummyMode = (typeof DUMMY_MODES)[number];

/** The most ticks a recorded clip may hold (30 s at 50 Hz). */
const MAX_CLIP_TICKS = 1500;

/** Records the practice player's commands, one per tick, up to `limit` ticks; `clip()` is a copy to feed `loadClip`. */
export class ClipRecorder {
  private readonly cmds: Command[] = [];
  constructor(readonly limit: number = MAX_CLIP_TICKS) {}
  get full(): boolean {
    return this.cmds.length >= this.limit;
  }
  get length(): number {
    return this.cmds.length;
  }
  push(cmd: Command): void {
    if (!this.full) this.cmds.push(cmd);
  }
  clip(): readonly Command[] {
    return this.cmds.slice();
  }
}

/** Mirrors a recorded command for the foe: it faces the other way, so left and right swap. */
export function mirrorCommand(cmd: Command): Command {
  const l = (cmd & Cmd.left) !== 0;
  const r = (cmd & Cmd.right) !== 0;
  return (cmd & ~(Cmd.left | Cmd.right)) | (l ? Cmd.right : 0) | (r ? Cmd.left : 0);
}

/**
 * The practice foe as an `Agent` (no core change, like tutorial IDLE_AGENT). All memory is in `save()`, so a rollback or
 * a replay of the same observations gives the same commands. The clip is data of the dummy, not of its saved state: set it
 * before the match starts (it is saved too, so a load restores a dummy that never had it set).
 */
export class TrainingDummy implements Agent {
  readonly id = 'training-dummy';
  private mode: DummyMode;
  private hitSeen = false;
  private wasStunned = false;
  private lastHp = -1;
  private clip: readonly Command[] = [];
  private clipStart = 0;
  private ghost: Agent | undefined;
  /** For the input display only (not part of `save()`): the newest command, and all commands since `takeInput`. */
  private held: Command = NO_COMMAND;
  private pressed: Command | undefined;

  /** `counterCommand` is the attack `counter` presses (the foe's first ability that hits). */
  constructor(mode: DummyMode = 'stand', private readonly counterCommand: Command = Cmd.primary) {
    this.mode = mode;
  }

  getMode(): DummyMode {
    return this.mode;
  }

  /** Switching mode forgets the first-hit and stun memory, so guardAfterHit waits for a fresh hit. */
  setMode(mode: DummyMode): void {
    this.mode = mode;
    this.hitSeen = false;
    this.wasStunned = false;
    this.lastHp = -1;
  }

  /** Loads a clip; playback restarts from its first command at the next observed tick. */
  loadClip(clip: readonly Command[]): void {
    this.clip = clip.slice(0, MAX_CLIP_TICKS);
    this.clipStart = -1;
  }

  /**
   * While set, the commands come from this agent (a replay ghost), tick-exact and unmirrored; once its recording ends it
   * returns NO_COMMAND, so the dummy idles. `undefined` returns to the current mode. Not part of `save()`: like the
   * clip it is set by the app before the match, and a stateless ReplayAgent needs no memory.
   */
  setGhost(agent: Agent | undefined): void {
    this.ghost = agent;
  }

  /**
   * What the dummy has pressed since the last call, so a one-tick press is not lost between two display samples; with no
   * tick in between (a frame gap, a pause) it is the command still held.
   */
  takeInput(): Command {
    const out = this.pressed ?? this.held;
    this.pressed = undefined;
    return out;
  }

  observe(view: ObservationView, tick: number): Command {
    const cmd = this.decide(view, tick);
    this.held = cmd;
    this.pressed = (this.pressed ?? NO_COMMAND) | cmd;
    return cmd;
  }

  private decide(view: ObservationView, tick: number): Command {
    const stun = view.arcade?.selfStun ?? 0;
    const hp = view.self?.hp ?? 0;
    const hurt = this.lastHp >= 0 && hp < this.lastHp;
    this.lastHp = hp;
    if (hurt || stun > 0 || (view.arcade?.oppCombo ?? 0) > 0) this.hitSeen = true;
    const free = stun === 0;
    const recovered = this.wasStunned && free;
    this.wasStunned = !free;
    if (view.self === undefined) return NO_COMMAND;
    if (this.ghost !== undefined) return this.ghost.observe(view, tick);
    switch (this.mode) {
      case 'stand':
        return NO_COMMAND;
      case 'guard':
        return Cmd.guard;
      case 'guardAfterHit':
        return this.hitSeen ? Cmd.guard : NO_COMMAND;
      case 'counter':
        return recovered ? this.counterCommand : NO_COMMAND;
      case 'dashAway': {
        if (view.opponent === undefined || !free) return NO_COMMAND;
        const away = view.self.x < view.opponent.x ? Cmd.left : Cmd.right;
        return (view.arcade === undefined || view.arcade.dashIn === 0 ? Cmd.dash : NO_COMMAND) | away;
      }
      case 'playback': {
        if (this.clip.length === 0) return NO_COMMAND;
        if (this.clipStart < 0) this.clipStart = tick;
        const c = this.clip[(tick - this.clipStart) % this.clip.length] ?? NO_COMMAND;
        return mirrorCommand(c);
      }
    }
  }

  save(): AgentState {
    return {
      mode: this.mode,
      hitSeen: this.hitSeen,
      wasStunned: this.wasStunned,
      lastHp: this.lastHp,
      clipStart: this.clipStart,
      clip: this.clip.slice(),
    };
  }

  load(state: AgentState): void {
    const r = stateRecord(state, this.id);
    const mode = r['mode'];
    if (typeof mode !== 'string' || !(DUMMY_MODES as readonly string[]).includes(mode)) {
      throw new TypeError(`${this.id}: unknown mode`);
    }
    const clip = r['clip'];
    if (!Array.isArray(clip)) throw new TypeError(`${this.id}: clip is not an array`);
    this.mode = mode as DummyMode;
    this.hitSeen = r['hitSeen'] === true;
    this.wasStunned = r['wasStunned'] === true;
    this.lastHp = stateNumber(r, 'lastHp');
    this.clipStart = stateNumber(r, 'clipStart');
    this.clip = clip.map((c) => (typeof c === 'number' ? c : 0));
  }
}
