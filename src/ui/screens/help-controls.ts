import { ASSIST_ENABLED, MAGIC_ENABLED, MAGIC_ORB, MAGIC_SPELLS, MagicSpell } from '@core/menu-index';
import { CLEANSE_COOLDOWN, FREEZE_TEXT, ORB_CAP, ORB_REGEN_TICKS, ORB_START, SUPPORT_HEAL_COOLDOWN } from '../../game/platform/cleanse-info';
import { getPadOverrides, padButtonFor, padButtonLabel, type PadOverrides } from '../../game/platform/input/pad-bindings';
import { codeLabel, type Bindings, type GameAction } from '../../game/platform/input/bindings';

interface ControlRow {
  readonly action: string;
  readonly keys: string;
  /** Single keys shown as chips in the table (the text in `keys` stays the plain-words form). */
  readonly chips?: readonly string[];
}
interface ControlSection {
  readonly title: string;
  readonly rows: readonly ControlRow[];
  /** Column headings, when the rows are not an action and its input. */
  readonly heads?: readonly [string, string];
}

/** The partner form of Cleanse (team games): the same button with Down held, on any input. */
const PARTNER_CLEANSE_ROW: ControlRow = { action: 'Partner Cleanse', keys: 'With a partner, hold Down and press Cleanse' };

/** A row for one fixed physical key, named when read by what the player's keyboard layout prints on it. */
const fixed = (action: string, code: string): ControlRow => ({
  action,
  get keys() { return codeLabel(code); },
  get chips() { return [codeLabel(code)]; },
});

/** Player 2's fixed keys (local two-player; not rebindable). Mirrors P2_BINDINGS in src/game/input/local-two.ts (a test pins it). */
export const P2_KEYS: readonly ControlRow[] = [
  { action: 'Move', get keys() { return ['KeyI', 'KeyJ', 'KeyK', 'KeyL'].map(codeLabel).join(' '); } },
  fixed('Attack', 'KeyU'),
  fixed('Second attack', 'KeyO'),
  fixed('Dash', 'KeyY'),
  fixed('Guard (hold)', 'KeyN'),
  fixed('Weather', 'KeyT'),
  fixed('Charge', 'KeyG'),
  fixed('Super', 'KeyB'),
  fixed('Trap', 'KeyM'),
  fixed('Element', 'Semicolon'),
  fixed('Cleanse', 'Quote'),
  fixed('Bench Heal', 'BracketRight'),
  PARTNER_CLEANSE_ROW,
  fixed('Run Away / Run Towards', 'Slash'),
  fixed('Tag', 'Period'),
  fixed('Tag 2', 'Comma'),
];

const P1_ROWS: readonly (readonly [string, GameAction])[] = [
  ['Attack', 'slot1'],
  ['Second attack', 'slot2'],
  ['Snag (some heroes)', 'capture'],
  ['Dash', 'dash'],
  ['Guard (hold)', 'guard'],
  ['Weather', 'weather'],
  ['Charge', 'charge'],
  ['Super', 'super'],
  ['Trap', 'trap'],
  ['Element', 'elemental'],
  ['Cleanse', 'cleanse'],
  ['Bench Heal', 'benchHeal'],
  ['Run Away / Run Towards', 'run'],
  ['Tag', 'slot3'],
  ['Tag 2', 'slot4'],
];

/** Assist call (flag yAssist): shown in Help only while `ASSIST_ENABLED` is on. Key G mirrors ASSIST_KEY in src/game/input/key-map.ts. */
const ASSIST_P1_ROW: ControlRow = fixed('Assist', 'KeyG');
const ASSIST_PAD_ROW: ControlRow = { action: 'Assist', keys: 'Flick the right stick' };

/** G is not rebindable and only calls the assist while no action is bound to it. */
export const assistKeyFree = (b: Bindings): boolean => !(Object.values(b) as readonly (readonly string[])[]).some((codes) => codes.includes('KeyG'));

const keysOf = (b: Bindings, a: GameAction): string => b[a].map(codeLabel).join(' or ') || 'unbound';

/** Player 1's keyboard controls, read from the live bindings so rebinds show. */
export function player1Rows(b: Bindings): readonly ControlRow[] {
  const move = (['up', 'left', 'down', 'right'] as const).map((a) => keysOf(b, a)).join(', ');
  const rows = P1_ROWS.map(([action, a]) => {
    // Two rows name more than their own binding: the extra Cleanse key (slot5) Cleanses in a fight, and Tab also runs
    // (hard-wired, not a binding).
    const keys = [...b[a], ...(a === 'cleanse' ? b.slot5 : [])].map(codeLabel);
    if (a === 'run') keys.push('Tab');
    return { action, keys: keys.length > 0 ? keys.join(' or ') : 'unbound', chips: keys };
  });
  const at = rows.findIndex((r) => r.action === 'Bench Heal') + 1;
  return [{ action: 'Move (up, left, down, right)', keys: move }, ...rows.slice(0, at), PARTNER_CLEANSE_ROW, ...rows.slice(at)];
}

/** Player-facing words for a standard-mapping button (the Settings names are short codes such as LB or L3). */
const PAD_WORDS: Readonly<Record<number, string>> = {
  4: 'Left bumper',
  5: 'Right bumper',
  6: 'Left trigger',
  7: 'Right trigger',
  8: 'Back',
  10: 'Press the left stick',
  11: 'Press the right stick',
  16: 'Home (the guide button)',
};
export const padWords = (i: number): string => PAD_WORDS[i] ?? padButtonLabel(i);

/**
 * Help action to the Settings pad row that drives it in a match. Every match uses the partner-game map (ROW_CMDS in
 * src/game/input/gamepad.ts), where the `capture` row is Trap and the `swap2` row is Dash.
 */
const PAD_HELP_ROWS: readonly (readonly [string, string])[] = [
  ['Attack', 'primary'],
  ['Second attack', 'secondary'],
  ['Snag (some heroes)', 'primary'],
  ['Dash', 'swap2'],
  ['Guard (hold)', 'swap3'],
  ['Weather', 'weather'],
  ['Charge', 'charge'],
  ['Super', 'swap4'],
  ['Trap', 'capture'],
  ['Element', 'elemental'],
  ['Cleanse', 'cleanse'],
  ['Bench Heal', 'benchHeal'],
  ['Tag', 'swap1'],
  ['Tag 2', 'swap2'],
  ['Run Away / Run Towards', 'run'],
  ['Pause', 'pause'],
];

/** The rows whose words are not just their one button. */
function padSpecial(o: PadOverrides): Readonly<Record<string, string>> {
  const words = (id: string): string => padWords(padButtonFor(o, id));
  const chord = padButtonFor(o, 'benchHeal');
  return {
    // A hero's Snag is one of their two attacks (ARCADE_SNAG_SLOT), so it has no button of its own.
    'Snag (some heroes)': `${words('primary')} or ${words('secondary')}, whichever attack is your hero's Snag`,
    // Tag with the right stick held (KeyboardAgent); with assists, only a quick flick without Tag calls the partner.
    'Tag 2': `${words('swap1')} while the right stick is held to any side`,
    // The default is a button most pads lack; the two-button chord works on any pad.
    'Bench Heal': chord === padButtonFor({}, 'benchHeal') ? 'With a partner, hold Down and press Element' : words('benchHeal'),
  };
}

/** Under the action bar: the pad has no numbered boxes, so name two basics (after any rebind) and point at its table. */
export function gamepadNote(o: PadOverrides = getPadOverrides()): string {
  const words = (id: string): string => padWords(padButtonFor(o, id));
  return `On a gamepad: Attack is ${words('primary')}, Dash is ${words('swap2')}. The Gamepad table in Controls has the rest.`;
}

/** The gamepad controls, read from the live pad overrides so rebinds in Settings show. */
export function gamepadRows(o: PadOverrides = getPadOverrides()): readonly ControlRow[] {
  const dirs = ['up', 'down', 'left', 'right'].map((id) => padButtonFor(o, id));
  const moved = dirs.some((b, i) => b !== 12 + i);
  const move = moved ? `Left stick or ${dirs.map(padButtonLabel).join(', ')}` : 'Left stick or d-pad';
  const special = padSpecial(o);
  const rows: ControlRow[] = PAD_HELP_ROWS.map(([action, id]) => ({ action, keys: special[action] ?? padWords(padButtonFor(o, id)) }));
  rows.splice(rows.findIndex((r) => r.action === 'Bench Heal') + 1, 0, PARTNER_CLEANSE_ROW);
  return [{ action: 'Move', keys: move }, ...rows];
}

export const GAMEPAD_ROWS: readonly ControlRow[] = gamepadRows({});

export const SYSTEM_ROWS: readonly ControlRow[] = [
  { action: 'Pause (in a fight)', get keys() { return `Escape or Shift-${codeLabel('KeyP')}`; } },
  { action: 'Mute (in a fight)', get keys() { return `Ctrl-${codeLabel('KeyM')}`; } },
  { action: 'Fullscreen (in a fight or on the Board)', get keys() { return codeLabel('KeyF'); } },
  { action: 'Back (menus)', keys: 'Escape' },
  { action: 'Gamepad in menus', keys: 'D-pad or left stick moves, A chooses, B goes back, LB and RB step through every control' },
];

/** A spell's price in whole orbs, from the sim data: "1 orb", "2 orbs". */
export function orbsText(spell: MagicSpell): string {
  const n = MAGIC_SPELLS[spell].cost / MAGIC_ORB;
  return `${String(n)} ${n === 1 ? 'orb' : 'orbs'}`;
}

const spellRow = (action: string, spell: MagicSpell, text: string): ControlRow => ({ action, keys: `${orbsText(spell)}. ${text}` });

/**
 * Magic orbs: shown in Help only while `MAGIC_ENABLED` is on. Only spells a pickable hero can cast are listed, so Remove
 * (the Element of the story-only void characters) has no row.
 */
export const MAGIC_ROWS: readonly ControlRow[] = [
  { action: 'Magic orbs', keys: `Spells cost magic orbs. Your team holds up to ${String(ORB_CAP)}, starts each round with ${String(ORB_START)} and gains 1 every ${String(ORB_REGEN_TICKS / 50)} s.` },
  spellRow('Freeze', MagicSpell.Freeze, `Water's Element. ${FREEZE_TEXT}`),
  spellRow('Ember', MagicSpell.Ember, "Fire's Element."),
  spellRow('Gale', MagicSpell.Gale, "Air's Element."),
  spellRow('Stoneskin', MagicSpell.Stoneskin, "Earth's Element."),
  spellRow('Cleanse', MagicSpell.Cleanse, 'Ends your own roots, slows, burn, venom, bleed and shock.'),
  spellRow('Partner Cleanse', MagicSpell.PartnerCleanse, `With a partner, hold down and press Cleanse to clear them instead. Then Cleanse and Bench Heal wait ${String(CLEANSE_COOLDOWN / 50)} s.`),
  spellRow('Bench Heal', MagicSpell.Heal, `With a partner, hold down and press Element to heal them on the bench. Then Bench Heal and Partner Cleanse wait ${String(SUPPORT_HEAL_COOLDOWN / 50)} s.`),
];

export function controlSections(
  b: Bindings,
  assistOn: boolean = ASSIST_ENABLED,
  magicOn: boolean = MAGIC_ENABLED,
): readonly ControlSection[] {
  const assistKey = assistOn && assistKeyFree(b);
  return [
    { title: 'Keyboard, Player 1', rows: assistKey ? [...player1Rows(b), ASSIST_P1_ROW] : player1Rows(b) },
    { title: 'Keyboard, Player 2 (two players on one keyboard)', rows: P2_KEYS },
    { title: 'Gamepad', rows: assistOn ? [...gamepadRows(), ASSIST_PAD_ROW] : gamepadRows() },
    { title: 'Shortcuts', rows: SYSTEM_ROWS },
    ...(magicOn ? [{ title: 'Magic', heads: ['Spell', 'Cost and effect'] as const, rows: MAGIC_ROWS }] : []),
  ];
}
