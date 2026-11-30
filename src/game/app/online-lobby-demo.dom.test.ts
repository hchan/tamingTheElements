import { describe, expect, it } from 'vitest';
import { mountLobbyDemo, unmountLobbyDemo } from './online-lobby-demo';

describe('lobby demo', () => {
  it('mounts four canned rows with Host shown and unmounts cleanly', () => {
    const c = document.createElement('div');
    mountLobbyDemo(c);
    expect(c.querySelectorAll('.onlineLobbyRow')).toHaveLength(4);
    expect((c.querySelector('#lobbyHost') as HTMLElement).hidden).toBe(false);
    unmountLobbyDemo();
    expect(c.children).toHaveLength(0);
  });
});
