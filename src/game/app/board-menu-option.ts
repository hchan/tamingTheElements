// Slice F (pure part): the Board toggle shown on the Versus team-select screen. Versus only: a board run does not use the World
// Tour ladder. The copy never uses the mode words (CLAUDE.md "Player-facing words").
import type { ArcadeAiLevel } from './arcade-pick';

export interface BoardMenuOption {
  readonly id: 'boardToggle';
  readonly label: string;
  /** One plain-words line beside the checkbox. */
  readonly sub: string;
  /** The line while ticked: a board run draws both teams and the computer plays the other side. */
  readonly subOn: string;
  /** A saved unfinished game is waiting, so ticking opens it. */
  readonly resumes?: boolean;
}

export const BOARD_MENU_OPTION: BoardMenuOption = {
  id: 'boardToggle',
  label: 'Board',
  sub: 'Move heroes on a board; each clash is a fight',
  subOn: 'Random heroes; you face the computer',
};

const LEVEL_WORDS: Readonly<Record<ArcadeAiLevel, string>> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };

/**
 * The toggle for the Board game on disk: an unfinished one is what ticking opens (`openBoardRun`), with the heroes and the
 * computer level it began with, so the line says that and not "random heroes". `unsaved`: the browser would not keep it and
 * only the page holds it, so the line does not call it saved.
 */
export function boardMenuOption(saved?: { readonly state: { readonly endedBy: unknown }; readonly level?: ArcadeAiLevel }, unsaved = false): BoardMenuOption {
  if (saved?.state.endedBy !== null) return BOARD_MENU_OPTION;
  return { ...BOARD_MENU_OPTION, subOn: `Your ${unsaved ? '' : 'saved '}game resumes (${LEVEL_WORDS[saved.level ?? 'normal']} AI)`, resumes: true };
}
