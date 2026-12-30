import { ASSIST_ENABLED, DEFAULT_SIM_FLAGS, MAGIC_ENABLED, MAGIC_ORB, MAGIC_SPELLS, METER_BARS, MagicSpell, TICK_MS, type SimFlags } from '@core/menu-index';
import { codeLabel, type Bindings, type GameAction } from '../../game/platform/input/bindings';

/** The short "how to fight" lessons, the numbered action bar and the hero picker steps, as words (Help page). */

interface HelpLesson {
  readonly title: string;
  readonly text: string;
}

/** Sim ticks per second (from TICK_MS). */
const TICKS_PER_SECOND = 1000 / TICK_MS;
/** What Cleanse ends (arcade/cleanse.ts), shared by both forms of its lesson. */
const CLEANSE_ENDS = 'Ends roots, slows, burn, venom, bleed, shock.';
/** The Run lesson while flag experimentalRunBoost is on (sim: systems/arcade/run-move.ts). */
const RUN_BOOST_TEXT = 'Ranged heroes Run Away, melee heroes Run Towards, faster than walking. A direction stops it.';
/** Added after Run while flag experimentalRunStunBreak is on (sim: systems/arcade/run.ts). */
const BREAK_FREE: HelpLesson = { title: 'Break free', text: 'Stunned? Press a ready Run. A stun mid-run spends it. Not after a Super or while rooted.' };

/** The Run change's two switches: each controls only its own words. */
type RunFlags = Pick<SimFlags, 'experimentalRunBoost' | 'experimentalRunStunBreak'>;

/** The core loop in the order a new fighter needs it; each lesson is one or two plain sentences. */
export const LESSONS: readonly HelpLesson[] = [
  { title: 'Move', text: 'Walk in eight directions. Your hero faces the enemy; hold a diagonal to aim.' },
  { title: 'Attack', text: 'The first two boxes on the bar. Each has a cooldown.' },
  { title: 'Dash', text: 'A quick burst; or press a direction twice. It needs a moment to recover.' },
  { title: 'Guard', text: 'Hold to soften hits; it can break. A fresh press cancels your unlanded swing or new shot.' },
  { title: 'Charge', text: 'Melee heroes lunge at the foe. Ranged heroes have none.' },
  { title: 'Run', text: 'Ranged heroes Run Away, melee heroes Run Towards. Press a direction to stop.' },
  { title: 'Weather', text: 'Ranged heroes fill it by casting, melee heroes by walking.' },
  { title: 'Sky', text: 'Your Weather cast takes over the SKY badge.' },
  { title: 'Changing sky', text: 'Sky shifts mid-fight: rain shortens burning, wind pushes shots. Watch the SKY badge.' },
  { title: 'Over time', text: 'BURN, VENOM, BLEED, SHOCK hurt; MEND heals.' },
  { title: 'Super', text: `Hits fill it. 1 bar: press it or both attacks. Late, hold at ${String(METER_BARS)} bars to hit all.` },
  { title: 'Tag', text: 'Swap a wounded hero for a fresh one. Tagging has a cooldown.' },
  // Team fights against the computer only: 1v1 has no partner, and online and two players on one keyboard play without it.
  ...(ASSIST_ENABLED ? [{ title: 'Assist', text: 'Team fight vs the computer: G or a right stick flick calls your partner for one move.' }] : []),
  { title: 'Trap and Element', text: "Trap: some wait, some hunt, some shield. Element: your hero's own power." },
  { title: 'Repeat stuns', text: 'Each extra STUN in a combo is shorter.' },
  { title: 'Cleanse', text: `${CLEANSE_ENDS} Ready in 10 s.` },
];

/**
 * `LESSONS` as Help shows them: with magic on, Cleanse says its orb cost and lock from the spell's data; with G bound to an
 * action (`gFree` false) the Assist lesson names only the stick, since G then does not call the partner. The Run words follow
 * the sim's default flags (`run`), so they appear when the Run change is switched on there.
 */
export function lessons(magicOn: boolean = MAGIC_ENABLED, gFree = true, run: RunFlags = DEFAULT_SIM_FLAGS): readonly HelpLesson[] {
  // Named here, not in LESSONS: what the key prints is learnt after boot.
  const assist = gFree ? `${codeLabel('KeyG')} or a right stick flick` : 'a right stick flick (gamepad)';
  const base = LESSONS.map((l) => (l.title === 'Assist' ? { ...l, text: l.text.replace('G or a right stick flick', assist) } : l));
  const list = base.flatMap((l) => {
    if (l.title !== 'Run') return [l];
    const lesson = run.experimentalRunBoost ? { ...l, text: RUN_BOOST_TEXT } : l;
    return run.experimentalRunStunBreak ? [lesson, BREAK_FREE] : [lesson];
  });
  if (!magicOn) return list;
  const { cost, lockTicks } = MAGIC_SPELLS[MagicSpell.Cleanse];
  const orbs = cost / MAGIC_ORB;
  const text = `${CLEANSE_ENDS} It costs ${String(orbs)} ${orbs === 1 ? 'orb' : 'orbs'} and is ready again in ${String(lockTicks / TICKS_PER_SECOND)} s.`;
  return list.map((l) => (l.title === 'Cleanse' ? { ...l, text } : l));
}

interface BarKey {
  readonly key: string;
  /** The action's other (first-listed) key when the box wears a different digit, e.g. H for Charge 8. */
  readonly alt?: string;
  readonly name: string;
}

/** The numbered row: each box wears its digit while that digit is bound to it, else the action's first key. */
const BAR: readonly (readonly [string, GameAction, string])[] = [
  ['Attack', 'slot1', 'Digit1'],
  ['Second attack', 'slot2', 'Digit2'],
  ['Trap', 'trap', 'Digit3'],
  ['Weather', 'weather', 'Digit4'],
  ['Super', 'super', 'Digit5'],
  ['Guard', 'guard', 'Digit6'],
  ['Dash', 'dash', 'Digit7'],
  ['Charge', 'charge', 'Digit8'],
  ['Tag', 'slot3', 'Digit9'],
  ['Tag 2', 'slot4', 'Digit0'],
  ['Element', 'elemental', 'Minus'],
  ['Cleanse', 'cleanse', 'Equal'],
  ['Run', 'run', 'Backquote'],
];

/** The action bar, left to right, as the key that fires each box now (so rebinds show). */
export function actionBarKeys(b: Bindings): readonly BarKey[] {
  return BAR.map(([name, action, code]) => {
    const keys = b[action];
    const use = keys.includes(code) ? code : keys[0];
    const first = keys[0];
    const alt = use !== undefined && first !== undefined && first !== use ? codeLabel(first) : undefined;
    return { name, key: use === undefined ? 'unbound' : codeLabel(use), ...(alt === undefined ? {} : { alt }) };
  });
}

/** Building a team on the hero picker, step by step (text only). */
export const pickerSteps = (): readonly string[] => [
  'Select a hero tile (click or Enter) to fill the next slot.',
  'To take a hero out, select its slot (marked Remove), or focus it and press Delete or Backspace.',
  `B on a gamepad, or ${codeLabel('KeyQ')} on the keyboard (Player 2: ${codeLabel('KeyO')}), takes out your last pick.`,
  'Once every slot holds a hero, press Fight! (in World Tour, Start tour).',
  'Y on a gamepad picks a random hero, and Start presses Fight! (in World Tour, Start tour).',
];

/** Symbol keys get a word next to their chip, so "-" never reads as a dash or a typo. */
export const KEY_WORDS: Readonly<Record<string, string>> = {
  '-': 'minus',
  '=': 'equals',
  ';': 'semicolon',
  "'": 'apostrophe',
  '.': 'full stop',
  ',': 'comma',
  '/': 'slash',
  '\\': 'backslash',
  '`': 'backquote',
  '[': 'left bracket',
  ']': 'right bracket',
};

/** The "Ways to play" section: one short paragraph per menu entry (player-facing words only). */
export const MODES_COPY: readonly string[] = [
  'World Tour: three heroes, nine stages; Challenges adds Daily Challenge, Survival, Ladder.',
  'Versus: one fight your way: heroes, opponent, level and arena.',
  'Online: Find an opponent, or play a friend on another device: one hosts, the other joins.',
  'Teams: in 2v2 and 3v3 one hero per side fights; Tag swaps in a rested one.',
];

/** Practice (Help > Practice, route `tutorial`): lessons over a real fight with an idle foe. The page links it by name. */
export const PRACTICE_COPY = 'Practice: learn the moves against an idle foe that never hits back.';
/** The "Reading the arena" section: shapes, floor patches, badges, weather and meters. */
export const ARENA_SHAPES = 'Fire is a triangle, water a circle, earth a square, air two zigzags, Eternal Void a hollow diamond.';
export const ARENA_PATCH_INTRO = 'Floor tiles help only a hero of the same element:';
export const ARENA_PATCHES: readonly string[] = [
  'FIRE x2: double damage.',
  'WATER +HP: slow healing.',
  'ROCK: only an earth hero crosses it; it stops shots.',
  'AIR x2: double speed.',
];
/** Air divert (sim: shotDiverted, live since SIM_VERSION 157): only on the air stage, for shots of any non-air hero. */
export const ARENA_AIR_DIVERT = 'On the air stage, shots from a hero who is not air bend downward more and more in an air patch.';
/** Fire burn (sim: TERRAIN_FIRE_BURN_ENABLED, live since SIM_VERSION 164). */
export const ARENA_FIRE_BURN = 'A hero of another element standing on a fire patch is burned.';
/** A cast weather turns the arena (sim: castTerrain, not Eclipse); the arena does not turn back when the weather ends. */
export const ARENA_WEATHER_TURNS: readonly string[] = [
  'Sun, Rain, Sand and Gale also turn the arena floor and its hazard to their element.',
  'It stays turned after the weather ends. Eclipse leaves the arena as it is.',
];
/** Stage hazards (sim: systems/arcade/hazard.ts); a test pins the numbers to its data. The first word is the warning chip's. */
export const ARENA_HAZARD_INTRO: readonly string[] = [
  'The arena floor also has a hazard of its element, each with a warning first.',
  'The first comes about 8 seconds into a round, then one every 13 to 17 seconds:',
];
export const ARENA_HAZARDS: readonly string[] = [
  'LAVA (fire): after 1 second a lane bursts and takes 4% of max health.',
  'RIPTIDE (water): after 1 second both fighters are pushed one way for 3 seconds.',
  'ROCKFALL (earth): after 2 seconds rocks hit where a fighter stood and take 5% of max health.',
  'GUST (air): after 1 second a wind band pushes for 2 seconds, harder on a dash or knockback.',
];
export const ARENA_HAZARD_SAFETY: readonly string[] = [
  'Only the fighters in play are hit. A hazard never takes your last health.',
  'Guard and going translucent do not stop lava or rocks, but a well-timed dash can slip through.',
];
export const ARENA_NOTES: readonly string[] = [
  ARENA_AIR_DIVERT,
  ARENA_FIRE_BURN,
  ...ARENA_WEATHER_TURNS,
  'A badge shows while you stand in your patch: FIRE x2, HEAL, ROCK PASS or AIR x2.',
  'Weather (SUN, RAIN, SAND, GALE, ECLIPSE) shows how long it lasts.',
  `When the SUPER meter holds one bar of ${String(METER_BARS)}, your Super is ready.`,
];
