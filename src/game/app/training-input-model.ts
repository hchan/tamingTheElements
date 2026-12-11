import { ACTION_LABELS, GAME_ACTIONS, actionForCode, type Bindings, type GameAction } from '../platform/input/bindings';

/** Pure model of the read-only input display on the training page: which actions the held key codes drive. */

/** Direction glyph by "x,y" axis pair; the single source for the training and replay input displays. */
export const DIR_ARROWS: Readonly<Record<string, string>> = {
  '0,0': '',
  '0,-1': '↑',
  '0,1': '↓',
  '-1,0': '←',
  '1,0': '→',
  '-1,-1': '↖',
  '1,-1': '↗',
  '-1,1': '↙',
  '1,1': '↘',
};

const DIRECTIONS: ReadonlySet<GameAction> = new Set<GameAction>(['up', 'down', 'left', 'right']);

export interface HeldInput {
  /** Direction arrow ("" for neutral); opposing keys cancel. */
  readonly arrow: string;
  /** Pressed non-direction actions, in `GAME_ACTIONS` order. */
  readonly buttons: readonly GameAction[];
  /** Visible text, "·" for no input. */
  readonly text: string;
  /** Screen-reader text, "no input" for none. */
  readonly spoken: string;
}

/** The held `KeyboardEvent.code` values mapped through the bindings. */
export function heldInput(codes: Iterable<string>, bindings: Bindings): HeldInput {
  const actions = new Set<GameAction>();
  for (const c of codes) {
    const a = actionForCode(bindings, c);
    if (a !== undefined) actions.add(a);
  }
  const axis = (neg: GameAction, pos: GameAction): number => (actions.has(pos) ? 1 : 0) - (actions.has(neg) ? 1 : 0);
  const arrow = DIR_ARROWS[`${String(axis('left', 'right'))},${String(axis('up', 'down'))}`] ?? '';
  const buttons = GAME_ACTIONS.filter((a) => actions.has(a) && !DIRECTIONS.has(a));
  const joined = [arrow, ...buttons.map((b) => ACTION_LABELS[b])].filter((s) => s !== '').join(' + ');
  return { arrow, buttons, text: joined === '' ? '·' : joined, spoken: joined === '' ? 'no input' : joined };
}
