import { MAGIC_ENABLED, MAGIC_ORB, MAGIC_SPELLS, METER_BARS, MagicSpell, TICK_MS } from '@core/menu-index';
import { codeLabel, type Bindings, type GameAction } from '../../game/platform/input/bindings';

/** The short "how to fight" lessons, the numbered action bar and the hero picker steps, as words (Help page). */

interface HelpLesson {
  readonly title: string;
  readonly text: string;
}

/** Sim ticks per second (from TICK_MS). */
const TICKS_PER_SECOND = 1000 / TICK_MS;
/** What Cleanse ends (arcade/cleanse.ts), shared by both forms of its lesson. */
const CLEANSE_ENDS = 'Shake off roots, slows, burn, venom, bleed and shock.';

/** The core loop in the order a new fighter needs it; each lesson is one or two plain sentences. */
export const LESSONS: readonly HelpLesson[] = [
  { title: 'Move', text: 'Walk in eight directions. Your hero faces the enemy; hold a direction to aim.' },
  { title: 'Attack', text: 'Two attacks, the first two boxes on the bar. Mix them; each has a cooldown.' },
  { title: 'Dash', text: 'A quick burst away from danger. It needs a moment to recover.' },
  { title: 'Guard', text: 'Hold to take less harm. Blocked hits wear the guard down; empty, it breaks and stuns you.' },
  { title: 'Charge', text: 'Melee heroes lunge at the foe. Ranged heroes have none.' },
  { title: 'Run', text: 'Ranged heroes Run Away, melee heroes Run Towards. Press a direction to stop.' },
  { title: 'Weather', text: 'Fills as ranged heroes cast and melee heroes walk. Spend it to turn the sky on your enemy.' },
  { title: 'Sky', text: 'A SKY badge names the weather of the stage. Your Weather cast takes the badge over.' },
  { title: 'Changing sky', text: 'Sky shifts mid-fight: rain shortens burning, gale pushes shots. Watch the SKY badge.' },
  { title: 'Burn and Mend', text: 'BURN hurts over time; rain shortens it. MEND heals over time.' },
  { title: 'Venom, Bleed, Shock', text: 'VENOM, BLEED and SHOCK hurt over time, like BURN.' },
  { title: 'Super', text: `Hits dealt and taken fill it. One bar of ${String(METER_BARS)} casts it; late on, hold all ${String(METER_BARS)} to hit every foe.` },
  { title: 'Tag', text: 'Swap a wounded hero for a fresh one. Tagging has a cooldown.' },
  { title: 'Trap and Element', text: "Trap: some wait, some hunt, some shield. Element: your hero's own power." },
  { title: 'Repeat stuns', text: 'STUN: extra hits stun less; long combos end it. Then plain hits briefly cannot stun.' },
  { title: 'Cleanse', text: `${CLEANSE_ENDS} About ten seconds to be ready again.` },
];

/** `LESSONS` as Help shows them: with magic on, Cleanse says its orb cost and lock from the spell's data. */
export function lessons(magicOn: boolean = MAGIC_ENABLED): readonly HelpLesson[] {
  if (!magicOn) return LESSONS;
  const { cost, lockTicks } = MAGIC_SPELLS[MagicSpell.Cleanse];
  const orbs = cost / MAGIC_ORB;
  const text = `${CLEANSE_ENDS} It costs ${String(orbs)} ${orbs === 1 ? 'orb' : 'orbs'} and is ready again in ${String(lockTicks / TICKS_PER_SECOND)} s.`;
  return LESSONS.map((l) => (l.title === 'Cleanse' ? { ...l, text } : l));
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
export const PICKER_STEPS: readonly string[] = [
  'Select a hero tile (click or Enter) to fill the next slot.',
  'Select it again, the x button on its slot, or Delete to take it out.',
  'Drag a slot off the team, or press B on a gamepad, to remove it.',
  'Fight starts once every slot holds a hero.',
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
  '`': 'backquote',
  '[': 'left bracket',
  ']': 'right bracket',
};

/** The "Ways to play" section: one short paragraph per menu entry (player-facing words only). */
export const MODES_COPY: readonly string[] = [
  'World Tour: three heroes, nine stages; Challenges adds Daily Challenge, Survival, Ladder.',
  'Versus: one fight your way: heroes, opponent, level and arena.',
  'Online: play a friend on another device. One hosts, the other joins.',
  'Teams: in 2v2 and 3v3 one hero per side fights; Tag swaps in a rested one.',
];

/** Practice (Help > Practice, route `tutorial`): lessons over a real fight with an idle foe. The page links it by name. */
export const PRACTICE_COPY = 'Practice: learn the moves against an idle foe that never hits back.';
/** Under the action bar: the pad has no numbered boxes, so point at its table. */
export const GAMEPAD_NOTE = 'On a gamepad: A attacks, right bumper dashes. The Gamepad table in Controls has the rest.';

/** The "Reading the arena" section: shapes, floor patches, badges, weather and meters. */
export const ARENA_SHAPES = 'Fire is a triangle, water a circle, earth a square, air a diamond, the Eternal Void a star.';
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
export const ARENA_NOTES: readonly string[] = [
  ARENA_AIR_DIVERT,
  ARENA_FIRE_BURN,
  'A badge shows while you stand in your patch: FIRE x2, HEAL, ROCK PASS or AIR x2.',
  'Weather (SUN, RAIN, SAND, GALE, ECLIPSE) shows how long it lasts.',
  `When the SUPER meter holds one bar of ${String(METER_BARS)}, your Super is ready.`,
];
