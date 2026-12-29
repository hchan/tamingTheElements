import { DEFAULT_BINDINGS, GAME_ACTIONS, codeLabel, type Bindings, type GameAction } from '../platform/input/bindings';

/**
 * Local two-player Arcade Versus (two humans, one keyboard): Player 2's fixed key set, on the right-hand block so it never
 * meets Player 1's defaults (arrows/WASD, Space/Enter, 0-9, minus, X, E, Q, R, H, C, Z, V) or the shell keys (F fullscreen, Shift-P
 * pause, Ctrl-M mute, Escape). Not rebindable (Player 1's are, on the Key Bindings screen); listed in the README and shown
 * on the battle screen. Capture and the fifth swap do not exist in Arcade, so they stay unbound.
 */
export const P2_BINDINGS: Bindings = {
  up: ['KeyI'],
  down: ['KeyK'],
  left: ['KeyJ'],
  right: ['KeyL'],
  slot1: ['KeyU'],
  slot2: ['KeyO'],
  slot3: ['Period'], // Tag (2v2 and 3v3); beside Tag 2, as V is Player 1's Element
  slot4: ['Comma'], // Tag 2 (3v3); Comma, because M is Trap
  slot5: [],
  capture: [],
  trap: ['KeyM'], // Trap (bit 6); plain M, Ctrl-M stays the mute key (reduceKey checks ctrl first)
  super: ['KeyB'],
  dash: ['KeyY'],
  guard: ['KeyN'],
  weather: ['KeyT'],
  charge: ['KeyG'],
  elemental: ['Semicolon'], // Element (FUN-DESIGN 2.24), beside L
  cleanse: ['Quote'], // Cleanse, beside Element
  run: ['Slash'], // Run Away / Run Towards, bottom right
  benchHeal: ['BracketRight'], // Bench Heal, beside Cleanse's row end
};

const HINT: readonly (readonly [GameAction, string])[] = [
  ['slot1', 'attack'], ['slot2', 'second attack'], ['dash', 'dash'], ['guard', 'guard (hold)'], ['super', 'super'], ['weather', 'weather'], ['charge', 'charge'], ['trap', 'trap'], ['elemental', 'element'], ['cleanse', 'cleanse'], ['run', 'run'], ['slot3', 'tag'], ['slot4', 'tag 2'],
];

/** The compact hint's actions and short labels (the rest stay on the pause screen and Help). */
const COMPACT: readonly (readonly [GameAction, string])[] = [
  ['slot1', 'attack'], ['slot2', 'attack 2'], ['dash', 'dash'], ['guard', 'guard'], ['super', 'super'], ['slot3', 'tag'], ['slot4', 'tag 2'],
];

/** "Player 2: I J K L move, U attack, ...": the keys of one binding set, in words (never colour). `compact` keeps the core keys only. */
export function controlsHint(who: string, b: Bindings, compact = false): string {
  const keys = (a: GameAction): string => b[a].map(codeLabel).join('/');
  const move = (['up', 'left', 'down', 'right'] as const).flatMap((a) => { const last = b[a][b[a].length - 1]; return last ? [codeLabel(last)] : []; }).join(' ');
  return `${who}: ${move} move, ${(compact ? COMPACT : HINT).filter(([a]) => b[a].length > 0).map(([a, w]) => `${keys(a)} ${w}`).join(', ')}`;
}

/** Every key bound in a set, for the conflict checks. */
export const boundCodes = (b: Bindings): string[] => GAME_ACTIONS.flatMap((a) => [...b[a]]);

/** The names of Player 1's keys that a local two-player match drops because Player 2 uses them. */
export function keysLostToPlayerTwo(b: Bindings): string[] {
  const p2 = new Set(boundCodes(P2_BINDINGS));
  return boundCodes(b).filter((c) => p2.has(c)).map(codeLabel);
}

/** Every default key, then keys no default uses: more than the other actions can hold at two keys each, so one is always free. */
const SPARE_CODES: readonly string[] = [
  ...GAME_ACTIONS.flatMap((a) => [...DEFAULT_BINDINGS[a]]),
  'KeyP', // plain P: only Shift-P pauses
  ...Array.from({ length: 10 }, (_, i) => `Numpad${String(i)}`),
];

/**
 * Player 1's keys for a local two-player match: every code Player 2 uses is dropped from them, so one key never drives both
 * players (the fighting-game preset puts P1 on J K L I U O N M, which are P2's). P1 keeps its other keys (Space, Enter, the number
 * row); an action left with none falls back to its default keys, or, when other actions hold those, to one spare key, so no
 * action the player had a key for is dead. Returns `b` itself when nothing clashes.
 */
export function playerOneForLocalTwo(b: Bindings): Bindings {
  const p2 = new Set(boundCodes(P2_BINDINGS));
  if (!boundCodes(b).some((c) => p2.has(c))) return b;
  const out: Record<GameAction, readonly string[]> = { ...b };
  const taken = new Set<string>();
  for (const a of GAME_ACTIONS) {
    out[a] = b[a].filter((c) => !p2.has(c));
    for (const c of out[a]) taken.add(c);
  }
  // Fallbacks come after every kept key is known, so a default never doubles a key another action already keeps.
  for (const a of GAME_ACTIONS) {
    if (out[a].length > 0 || b[a].length === 0) continue;
    out[a] = DEFAULT_BINDINGS[a].filter((c) => !p2.has(c) && !taken.has(c));
    for (const c of out[a]) taken.add(c);
  }
  // Spares come after every own default is claimed.
  for (const a of GAME_ACTIONS) {
    if (out[a].length > 0 || b[a].length === 0) continue;
    out[a] = SPARE_CODES.filter((c) => !p2.has(c) && !taken.has(c)).slice(0, 1);
    for (const c of out[a]) taken.add(c);
  }
  return out;
}
