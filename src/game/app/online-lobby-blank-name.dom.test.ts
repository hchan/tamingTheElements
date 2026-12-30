// @vitest-environment happy-dom
// Another player's (changed) client can send a room name of characters that draw nothing; the row must still say who it is.
import { describe, expect, it } from 'vitest';
import { nameBytes } from '../net/ws/lobby-protocol';
import { initialLobbyState, type LobbyState } from '../net/ws/lobby-state';
import { createLobbyView } from './online-lobby-view';

function shown(name: string): { row: string; join: string } {
  const view = createLobbyView({ host: () => undefined, cancel: () => undefined, join: () => undefined });
  const s: LobbyState = { ...initialLobbyState(), connected: true, supported: true, rows: [{ code: 'ABCDEF', element: 0, pingHint: 0, ageSec: 0, name: nameBytes(name) }] };
  view.render(s);
  return {
    row: view.root.querySelector('.onlineLobbyName')?.textContent ?? '',
    join: view.root.querySelector('.onlineLobbyJoin')?.getAttribute('aria-label') ?? '',
  };
}

describe('a room name that draws nothing', () => {
  it.each([
    ['direction marks', '‎‏‮'],
    ['Hangul fillers', 'ㅤㅤ'],
    ['blank Braille', '⠀⠀'],
    ['combining marks alone', '͏́'],
  ])('%s reads as an unnamed player', (_what, name) => {
    expect(shown(name)).toEqual({ row: 'Unnamed player', join: 'Join Unnamed player' });
  });

  it('a visible name in any script is kept as sent', () => {
    for (const name of ['Ann', 'דני', 'علي', '\u{1F525}', '<b>x</b>']) expect(shown(name).row).toBe(name);
  });
});
