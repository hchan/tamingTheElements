import { describe, expect, it } from 'vitest';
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
    expect(s.rows.length).toBeGreaterThan(0);
    expect(s.rows).toBe(DEMO_ROWS);
    expect({ ...s, connected: false, supported: false, rows: [] }).toEqual({ ...initialLobbyState(), connected: false, supported: false, rows: [] });
  });
});
