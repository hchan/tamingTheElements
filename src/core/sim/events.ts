/** Classic kinds are 1..30; Arcade-only kinds are 40..86 (docs/FUN-DESIGN.md section 2.1), never emitted in Classic. */
export const SimEventKind = {
  moved: 1, blocked: 2, damage: 22, died: 20, swapped: 21, captured: 23, captureFailed: 24, matchEnded: 30,
  hitStop: 40, hitConfirmed: 41, comboEnded: 42, guarded: 43, parried: 44, guardBroken: 45, dashed: 46, perfectDodge: 47, clash: 48, meterLevel: 49, superStarted: 50,
  superEnded: 51, tagIn: 52, roundStarted: 53, fight: 54, ko: 55, timeOver: 56, roundEnded: 57, recovered: 58,
  weatherChanged: 59, weatherEnded: 60, terrainChanged: 61, terrainSwap: 62, patchEntered: 63, patchLeft: 64,
  patchHeal: 65, projectileBlocked: 66,
  chargeStarted: 67, chargeEnded: 68,
  snag: 69,
  trapPlaced: 70, trapArmed: 71, trapTriggered: 72,
  elementalCast: 73, elementalEnded: 74, cleanse: 75,
  hazardWarn: 76, hazardStrike: 77, hazardHit: 78,
  /** Crowd control (flag withCrowdControl): started {id, cc (a CcKind; "kind" is the event kind), ticks, source, level}, ended {id, cc, reason}, resisted {id, cc, reason}. */
  ccStarted: 79, ccEnded: 80, ccResisted: 81,
  /** Over-time (flag withOverTime): otPulse {id, status, amount, source, heal: 0|1}, otEnded {id, status, reason (an OtEnd)}. */
  otPulse: 82, otEnded: 83,
  /** Run Away / Run Towards (FUN-DESIGN 2.29): runStarted {away: 0|1, until (game tick), broke: 0|1 (it ended a stun)}, runEnded {reason (a RunEnd)}. */
  runStarted: 84, runEnded: 85,
  /** Earth stage cover (FUN-DESIGN 2.15, SIM_VERSION 134): blastBlocked {x, y} when a rock covers a Fire Bomb blast. */
  blastBlocked: 86,
  /** Element gems (slice G1, GEMS_ON): gemTaken {team, gem (index), element (stage kind 1..4), power (0..2, -1 fizzle), x, y}, sourceId: the fighter. */
  gemTaken: 87,
  /** Apocalypse (flag APOCALYPSE_ENABLED): apocalypse {caster, hits (enemies damaged)}, sourceId: the caster. */
  apocalypse: 88,
  /** Air patch divert (flag TERRAIN_AIR_DIVERT_ENABLED, live since SIM_VERSION 157): projectileDiverted {x, y} the tick a shot enters an air patch and bends, sourceId: the shot. */
  projectileDiverted: 89,
  /** Assist (flag yAssist; arcade/assist.ts emits assistCalled, assistCast (the entry cast, only when something was cast) and assistEnded, the latter also from arcade/assist-phase.ts on a round reset and from arcade/assist-hit.ts when an enemy melee or shot hits the assistant (reason hit, after a `damage` whose target is the benched assistant)): assistCalled {team, assistant, variant}, assistCast {assistant, variant}, assistEnded {team, assistant, reason (an AssistEnd)}. */
  assistCalled: 90, assistCast: 91, assistEnded: 92,
  /** Luminance phase change (flag LUMINANCE_SIM_ON; arcade/luminance.ts `emitLuminancePhase`): luminancePhase {phase (index into LUMINANCE_PHASES)} on the first tick of each phase, sourceId 0. */
  luminancePhase: 93,
} as const;
export type SimEventKindValue = (typeof SimEventKind)[keyof typeof SimEventKind];

/** Stable id of an event is (tick, sourceId, kind, seq); seq is unique within a tick. */
export type SimEvent = {
  readonly tick: number;
  readonly sourceId: number;
  readonly kind: SimEventKindValue;
  readonly seq: number;
} & Readonly<Record<string, number>>;

/** Collects the events of one step and numbers them with a per-tick counter. */
export class EventSink {
  private seq = 0;
  readonly events: SimEvent[] = [];

  constructor(readonly tick: number) {}

  emit(sourceId: number, kind: SimEventKindValue, payload: Readonly<Record<string, number>> = {}): void {
    this.events.push({ ...payload, tick: this.tick, sourceId, kind, seq: this.seq++ });
  }
}
