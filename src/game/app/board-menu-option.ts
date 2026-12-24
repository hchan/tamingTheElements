// Slice F (pure part): the Board toggle shown on the Versus team-select screen. Versus only: a board run does not use the World
// Tour ladder. The copy never uses the mode words (CLAUDE.md "Player-facing words").
export interface BoardMenuOption {
  readonly id: 'boardToggle';
  readonly label: string;
  /** One plain-words line beside the checkbox. */
  readonly sub: string;
}

export const BOARD_MENU_OPTION: BoardMenuOption = { id: 'boardToggle', label: 'Board', sub: 'Move heroes on a board; each clash is a fight' };
