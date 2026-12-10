/**
 * Assist call tuning (dark slice of ideas/brainstorm/mvc-assists-and-tag.md; design in docs/FUN-DESIGN.md 2.31).
 * Data only: nothing in the sim imports this module, `ASSIST_ENABLED` is false and no command bit, SimState field or
 * event uses it yet, so no hash moves and SIM_VERSION is unchanged. All integers, game ticks (50 Hz) and per mille.
 *
 * ESTIMATE: every number below is a design estimate, not a measurement. Balance and go-live are later slices.
 */
export const ASSIST_ENABLED = false;

/** Cooldown in game ticks after an assist call (shared by the team, 12 s). ESTIMATE. */
export const ASSIST_COOLDOWN_TICKS = 600;
/** Extra damage the assisting hero takes while it is on screen, per mille (1500 = x1.5). ESTIMATE. */
export const ASSIST_DAMAGE_TAKEN_PM = 1500;

export type AssistKind = 'projectile' | 'antiAir' | 'heal' | 'pressure' | 'trap';

export interface AssistRow {
  readonly hero: string;
  readonly kind: AssistKind;
  /** Ticks the hero stays on screen (jump in, one move, leave). ESTIMATE. */
  readonly stayTicks: number;
  /** The ability slot (0 = primary, 1 = secondary) the hero casts. */
  readonly ability: 0 | 1;
}

function row(hero: string, kind: AssistKind, stayTicks: number, ability: 0 | 1): AssistRow {
  return { hero, kind, stayTicks, ability };
}

/** One row per playable hero (24: every character except the void Dummy and Eternal Void), in `CHARACTERS` order. ESTIMATE. */
export const ASSIST_TABLE: readonly AssistRow[] = Object.freeze([
  row('curomo', 'projectile', 60, 1),
  row('cyclonius', 'antiAir', 70, 0),
  row('echo', 'pressure', 60, 1),
  row('fiara', 'heal', 80, 0),
  row('ishimi', 'trap', 70, 0),
  row('lavax', 'pressure', 60, 0),
  row('morblass', 'projectile', 60, 0),
  row('pax', 'pressure', 70, 1),
  row('rokcore', 'projectile', 60, 1),
  row('sindarosa', 'projectile', 60, 0),
  row('treenoc', 'trap', 70, 0),
  row('wispera', 'heal', 80, 1),
  row('kindrel', 'pressure', 50, 0),
  row('nykra', 'antiAir', 60, 0),
  row('quarrak', 'projectile', 70, 0),
  row('hyalia', 'trap', 70, 0),
  row('brazgor', 'pressure', 70, 0),
  row('glimmaw', 'trap', 70, 0),
  row('durrok', 'pressure', 60, 0),
  row('zephra', 'projectile', 50, 0),
  row('ouroth', 'antiAir', 70, 1),
  row('abyssor', 'trap', 70, 0),
  row('vortigal', 'antiAir', 60, 0),
  row('umbrel', 'heal', 80, 1),
]);
