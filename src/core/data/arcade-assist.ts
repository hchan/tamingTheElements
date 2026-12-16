/**
 * Assist call tuning (dark slice of ideas/brainstorm/mvc-assists-and-tag.md; design in docs/FUN-DESIGN.md 2.31).
 * Data only: nothing in the sim imports this module, `ASSIST_ENABLED` is false and no command bit or event is emitted; the
 * dark `SimState.assist` block (flag yAssist) exists but no tick reads it, so no hash moves and SIM_VERSION is unchanged. All integers, game ticks (50 Hz) and per mille.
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

/** Game ticks the called hero takes to jump in before it casts (12 = 0.24 s). ESTIMATE. */
export const ASSIST_ENTRY_TICKS = 12;
/** Pixels behind the caller the assistant appears. ESTIMATE. */
export const ASSIST_OFFSET_PX = 96;
/** Normal and Hard AI call an assist only when the foe is within this many px of the caller. ESTIMATE. */
export const ASSIST_AI_RANGE_PX = 480;

/**
 * Per hero: beta kind (the other ability slot) and the gamma slot (an anti-air projectile), or null when the hero has no
 * projectile slot that is not already its alpha anti-air. Kinds follow the cast path (docs/FUN-DESIGN.md 2.31b); a test derives them.
 * ESTIMATE.
 */
const BETA_GAMMA: readonly (readonly [string, AssistKind, 0 | 1 | null])[] = [
  ['curomo', 'pressure', 1],
  ['cyclonius', 'projectile', null],
  ['echo', 'pressure', null],
  ['fiara', 'projectile', 1],
  ['ishimi', 'projectile', 1],
  ['lavax', 'pressure', 0],
  ['morblass', 'projectile', 1],
  ['pax', 'pressure', null],
  ['rokcore', 'pressure', 1],
  ['sindarosa', 'pressure', 0],
  ['treenoc', 'pressure', null],
  ['wispera', 'projectile', 0],
  ['kindrel', 'projectile', 1],
  ['nykra', 'pressure', null],
  ['quarrak', 'projectile', 0],
  ['hyalia', 'projectile', 0],
  ['brazgor', 'pressure', null],
  ['glimmaw', 'pressure', 0],
  ['durrok', 'pressure', null],
  ['zephra', 'pressure', 0],
  ['ouroth', 'pressure', null],
  ['abyssor', 'projectile', 1],
  ['vortigal', 'pressure', null],
  ['umbrel', 'projectile', 0],
];

/** Assist variants per hero key: index 0 alpha (the `ASSIST_TABLE` row), 1 beta (other slot), 2 gamma (anti-air projectile, some heroes). */
export const ASSIST_VARIANTS: ReadonlyMap<string, readonly AssistRow[]> = new Map(
  ASSIST_TABLE.map((alpha) => {
    const [, betaKind, gammaSlot] = BETA_GAMMA.find((b) => b[0] === alpha.hero) ?? [alpha.hero, 'pressure', null];
    const rows: AssistRow[] = [alpha, row(alpha.hero, betaKind, alpha.stayTicks, alpha.ability === 0 ? 1 : 0)];
    if (gammaSlot !== null) rows.push(row(alpha.hero, 'antiAir', 60, gammaSlot));
    return [alpha.hero, Object.freeze(rows)] as const;
  }),
);

/** The variant row (0 alpha, 1 beta, 2 gamma) for a hero key; undefined for an unknown hero or a variant the hero lacks. */
export function assistRowFor(hero: string, variant = 0): AssistRow | undefined {
  return ASSIST_VARIANTS.get(hero)?.[variant];
}
