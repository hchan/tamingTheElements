// Slice F (pure part): the Board toggle shown on the Versus team-select screen and in World Tour.
// Off unless the `boardMenu` flag is on; the copy never uses the mode words (CLAUDE.md "Player-facing words").
export type BoardMenuScreen = 'versus' | 'tour';

export interface BoardMenuOption {
  readonly id: 'boardToggle';
  readonly label: string;
  /** One plain-words line under the label. */
  readonly sub: string;
}

const SUBS: Readonly<Record<BoardMenuScreen, string>> = {
  versus: 'Move heroes on a board; each clash is a fight',
  tour: 'Play the tour as turns on a board',
};

/** The toggle for a screen, or null while the flag is off. */
export function boardMenuOption(flags: { readonly boardMenu: boolean }, screen: BoardMenuScreen): BoardMenuOption | null {
  if (!flags.boardMenu) return null;
  return { id: 'boardToggle', label: 'Board', sub: SUBS[screen] };
}
