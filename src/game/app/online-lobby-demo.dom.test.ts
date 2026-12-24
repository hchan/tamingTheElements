import { afterEach, describe, expect, it } from 'vitest';
import { initialLobbyState } from '../net/ws/lobby-state';
import { LOBBY_HOST_ID } from './online-lobby-view';
import { DEMO_ROWS, demoLobbyState, mountLobbyDemo, unmountLobbyDemo } from './online-lobby-demo';

describe('lobby demo', () => {
  it('mounts four canned rows with Host shown and unmounts cleanly', () => {
    const c = document.createElement('div');
    mountLobbyDemo(c);
    expect(c.querySelectorAll('.onlineLobbyRow')).toHaveLength(4);
    expect((c.querySelector(`#${LOBBY_HOST_ID}`) as HTMLElement).hidden).toBe(false);
    unmountLobbyDemo();
    expect(c.children).toHaveLength(0);
  });

  it('demoLobbyState is connected and supported with canned rows, all else initial', () => {
    const s = demoLobbyState();
    expect(s.connected).toBe(true);
    expect(s.supported).toBe(true);
    expect(s.rows).toHaveLength(4);
    expect(s.rows).toBe(DEMO_ROWS);
    expect({ ...s, connected: false, supported: false, rows: [] }).toEqual({ ...initialLobbyState(), connected: false, supported: false, rows: [] });
  });

  // Moved from tests/e2e/online-lobby-demo.spec.ts (left-alignment of the code line needs layout and stays page-level).
  afterEach(() => {
    unmountLobbyDemo();
    window.history.replaceState(null, '', '/');
  });

  it('lists Ember, Tidecaller, Gale, Boulder with a Join each, only Boulder Old, Cancel hidden', () => {
    const c = document.createElement('div');
    mountLobbyDemo(c);
    expect([...c.querySelectorAll('.onlineLobbyName')].map((n) => n.textContent)).toEqual(['Ember', 'Tidecaller', 'Gale', 'Boulder']);
    expect(c.querySelectorAll('.onlineLobbyJoin')).toHaveLength(4);
    expect(c.querySelectorAll('.onlineLobbyOld')).toHaveLength(1);
    expect([...c.querySelectorAll('.onlineLobbyAge')].map((n) => n.textContent)).toEqual(['Old']);
    expect((c.querySelector('#lobbyCancel') as HTMLElement).hidden).toBe(true);
  });

  it('lobbyHost=public shows Cancel but no code; private shows "Game code: ABC 234"', () => {
    for (const [mode, codeHidden] of [['public', true], ['private', false]] as const) {
      window.history.replaceState(null, '', `/?lobbyDemo=1&lobbyHost=${mode}`);
      const c = document.createElement('div');
      mountLobbyDemo(c);
      expect((c.querySelector('#lobbyCancel') as HTMLElement).hidden, mode).toBe(false);
      expect((c.querySelector('#lobbyCode') as HTMLElement).hidden, mode).toBe(codeHidden);
      if (!codeHidden) expect(c.querySelector('#lobbyCode')?.textContent).toBe('Game code: ABC 234');
      unmountLobbyDemo();
    }
  });
});
