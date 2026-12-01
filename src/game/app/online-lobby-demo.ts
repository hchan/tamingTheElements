import { initialLobbyState, type LobbyState } from '../net/ws/lobby-state';
import { nameBytes, type LobbyRow } from '../net/ws/lobby-protocol';
import { createLobbyView, type LobbyView } from './online-lobby-view';

/**
 * Canned Online lobby for `?lobbyDemo=1#online` (dev and test builds only, see main.ts): the real open-games view over a fixed
 * `LobbyState`, no sockets, no clock. Host, Cancel and Join do nothing here; the e2e spec photographs the panel.
 */
const row = (code: string, element: number, pingHint: number, ageSec: number, name: string): LobbyRow => ({ code, element, pingHint, ageSec, name: nameBytes(name) });

export const DEMO_ROWS: readonly LobbyRow[] = [
  row('AAAA', 0, 3, 5, 'Ember'),
  row('BBBB', 3, 9, 20, 'Tidecaller'),
  row('CCCC', 1, 18, 41, 'Gale'),
  row('DDDD', 2, 0, 500, 'Boulder'),
];

export function demoLobbyState(): LobbyState {
  return { ...initialLobbyState(), connected: true, supported: true, rows: DEMO_ROWS };
}

let view: LobbyView | undefined;

export function mountLobbyDemo(container: HTMLElement): void {
  const h = (): void => undefined;
  view = createLobbyView({ host: h, cancel: h, join: h });
  container.append(view.root);
  view.render(demoLobbyState(), 0);
}

export function unmountLobbyDemo(): void {
  view?.root.remove();
  view = undefined;
}
