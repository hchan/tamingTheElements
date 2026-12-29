// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { rot13 } from '../net/ws/chat-filter';
import { nameBytes } from '../net/ws/lobby-protocol';
import { LOBBY_AGING_SEC, initialLobbyState, type LobbyIssue, type LobbyState } from '../net/ws/lobby-state';
import { PING_FAIR_MAX, PING_NEAR_MAX } from './lobby-ping';
import { CONNECTING_TEXT } from './online-quick-model';
import { createLobbyView, LOBBY_CANCEL_ID, LOBBY_ELEMENTS, LOBBY_HOST_ID, LOBBY_LIST_ID, LOBBY_LONG_ROWS, lobbyElementName, noteFor, pingWord } from './online-lobby-view';
import { expectIdrefsResolve } from './aria-idrefs-testkit';
import { FORBIDDEN_WORDS_RE as FORBIDDEN } from '@ui/forbidden-words-testkit';


const live = (over: Partial<LobbyState> = {}): LobbyState => ({ ...initialLobbyState(), connected: true, supported: true, ...over });
const row = (code: string, element: number, pingHint: number, name = 'Ann') => ({ code, element, pingHint, ageSec: 0, name: nameBytes(name) });

describe('pingWord', () => {
  it('is empty for an unknown ping', () => {
    expect(pingWord(0)).toBe('');
  });
  it('buckets Near, Fair, Far at the band edges', () => {
    expect(pingWord(1)).toBe('Near');
    expect(pingWord(PING_NEAR_MAX)).toBe('Near');
    expect(pingWord(PING_NEAR_MAX + 1)).toBe('Fair');
    expect(pingWord(PING_FAIR_MAX)).toBe('Fair');
    expect(pingWord(PING_FAIR_MAX + 1)).toBe('Far');
    expect(pingWord(255)).toBe('Far');
  });
});

describe('lobbyElementName', () => {
  it('maps wire bytes to element names and falls back to Unknown', () => {
    expect(LOBBY_ELEMENTS.map((_, i) => lobbyElementName(i))).toEqual(['Fire', 'Air', 'Earth', 'Water', 'Void']);
    expect(lobbyElementName(5)).toBe('Unknown');
    expect(lobbyElementName(-1)).toBe('Unknown');
  });
});

describe('noteFor', () => {
  it('picks the first applicable problem in priority order', () => {
    const all = live({ mismatch: 'sim', connected: false, supported: false, joining: 'AB', expired: true, issue: 'full' });
    expect(noteFor(all)).toBe('This version cannot play against the other players. Reload the page.');
    expect(noteFor({ ...all, mismatch: undefined })).toBe(CONNECTING_TEXT);
    expect(noteFor({ ...all, mismatch: undefined, connected: true })).toBe('Open games are not available right now. Find an opponent still works.');
    expect(noteFor({ ...all, mismatch: undefined, connected: true, supported: true })).toBe('Joining...');
    expect(noteFor({ ...all, mismatch: undefined, connected: true, supported: true, joining: undefined })).toBe('Your game timed out. Host it again to keep waiting.');
    expect(noteFor(live({ issue: 'full' }))).toBe('No more open games can be listed right now.');
    expect(noteFor(live())).toBe('');
    expect(noteFor(live({ issue: 'room-full', expired: false }))).toBe('That game is already full. Pick another.');
    expect(noteFor(live({ issue: 'room-full', expired: true }))).toBe('Your game timed out. Host it again to keep waiting.');
    expect(noteFor(live({ issue: 'rate-limited' }))).not.toBe('');
    expect(noteFor(live({ issue: undefined }))).toBe('');
  });
});

describe('createLobbyView render', () => {
  const handlers = () => ({ host: vi.fn(), cancel: vi.fn(), join: vi.fn() });

  it('names the scrolling list, which Firefox makes a Tab stop', () => {
    const list = createLobbyView(handlers()).root.querySelector('ul');
    expect(list?.getAttribute('aria-labelledby')).toBe('lobbyHeading');
    expect(list?.hasAttribute('tabindex')).toBe(false);
  });

  it('aria-labelledby resolves to the Open games heading', () => {
    const v = createLobbyView(handlers());
    expect(expectIdrefsResolve(v.root)).toEqual(['lobbyHeading', 'lobbyHeading']); // the section and its list
    expect(v.root.querySelector('#lobbyHeading')?.textContent).toBe('Open games');
  });

  it('shows element and ping word per row, and Join calls back with the code', () => {
    const h = handlers();
    const v = createLobbyView(h);
    v.render(live({ rows: [row('AAAA', 0, 3), row('BBBB', 3, 20), row('CCCC', 1, 0)] }));
    const metas = [...v.root.querySelectorAll('.onlineLobbyMeta')].map((n) => n.textContent);
    expect(metas).toEqual(['Fire · Near', 'Water · Far', 'Air']);
    v.root.querySelector<HTMLButtonElement>('button[data-code="BBBB"]')?.click();
    expect(h.join).toHaveBeenCalledWith('BBBB');
  });

  it('masks a rude row name in the row text and the Join aria-label, and leaves clean names alone', () => {
    const w = rot13('shpx');
    const v = createLobbyView(handlers());
    v.render(live({ rows: [row('AAAA', 0, 3, w), row('BBBB', 0, 3, 'Ann')] }));
    const names = [...v.root.querySelectorAll('.onlineLobbyName')].map((n) => n.textContent);
    expect(names).toEqual(['****', 'Ann']);
    const labels = [...v.root.querySelectorAll('button[data-code]')].map((b) => b.getAttribute('aria-label'));
    expect(labels).toEqual(['Join ****', 'Join Ann']);
    expect(v.root.innerHTML.toLowerCase()).not.toContain(w);
  });

  it('marks the row being joined and sets aria-busy on the list only while joining', () => {
    const v = createLobbyView(handlers());
    const rows = [row('AAAA', 0, 3), row('BBBB', 3, 3)];
    v.render(live({ rows }));
    const list = v.root.querySelector(`#${LOBBY_LIST_ID}`);
    expect(list?.getAttribute('aria-busy')).toBe('false');
    expect(v.root.querySelectorAll('.onlineLobbyJoining').length).toBe(0);
    v.render(live({ rows, joining: 'BBBB' }));
    expect(list?.getAttribute('aria-busy')).toBe('true');
    const marked = v.root.querySelectorAll('.onlineLobbyJoining');
    expect(marked.length).toBe(1);
    expect(marked[0]?.querySelector('button')?.dataset['code']).toBe('BBBB');
    v.render(live({ rows }));
    expect(v.root.querySelectorAll('.onlineLobbyJoining').length).toBe(0);
  });

  it('marks the panel long from LOBBY_LONG_ROWS rows and clears the mark when the list shrinks', () => {
    const v = createLobbyView(handlers());
    const rows = (n: number) => Array.from({ length: n }, (_, i) => row(`R${String(i)}AA`, 0, 3));
    v.render(live({ rows: rows(LOBBY_LONG_ROWS - 1) }));
    expect(v.root.classList.contains('onlineLobbyLong')).toBe(false);
    v.render(live({ rows: rows(LOBBY_LONG_ROWS) }));
    expect(v.root.classList.contains('onlineLobbyLong')).toBe(true);
    v.render(live({ rows: rows(1) }));
    expect(v.root.classList.contains('onlineLobbyLong')).toBe(false);
  });

  it('shows the empty line when usable with no rows, and Host / Cancel visibility follows hosting', () => {
    const v = createLobbyView(handlers());
    v.render(live());
    expect(v.root.querySelector('.onlineLobbyEmpty')).not.toBeNull();
    expect(v.root.querySelector<HTMLElement>(`#${LOBBY_HOST_ID}`)?.hidden).toBe(false);
    expect(v.root.querySelector<HTMLElement>(`#${LOBBY_CANCEL_ID}`)?.hidden).toBe(true);
    v.render(live({ opening: true }));
    expect(v.root.querySelector<HTMLElement>(`#${LOBBY_HOST_ID}`)?.hidden).toBe(true);
    expect(v.root.querySelector<HTMLElement>(`#${LOBBY_CANCEL_ID}`)?.hidden).toBe(false);
  });

  it('keeps keyboard focus on the Host / Cancel pair when they swap', () => {
    const v = createLobbyView(handlers());
    document.body.append(v.root);
    v.render(live());
    const host = v.root.querySelector<HTMLElement>(`#${LOBBY_HOST_ID}`);
    const cancel = v.root.querySelector<HTMLElement>(`#${LOBBY_CANCEL_ID}`);
    host?.focus();
    v.render(live({ opening: true }));
    expect(document.activeElement).toBe(cancel);
    v.render(live());
    expect(document.activeElement).toBe(host);
    v.root.remove();
  });

  // The panel is a plain section of the Online screen (Back lives in the screen, not here) and is not a focus trap: Tab leaves it
  // at either end and the browser carries on through the page. So the contract is document order with no positive tabindex,
  // hidden or disabled controls skipped, and no Tab key handler that could swallow the key.
  const tabStops = (root: HTMLElement): string[] =>
    [...root.querySelectorAll<HTMLButtonElement>('button')]
      .filter((b) => !b.hidden && !b.disabled && b.tabIndex >= 0)
      .map((b) => b.dataset['code'] ?? b.id);

  it('tabs through Host, then the Join rows in list order, and never traps or reorders focus', () => {
    const v = createLobbyView(handlers());
    document.body.append(v.root);
    v.render(live({ rows: [row('AAAA', 0, 3), row('BBBB', 3, 20), row('CCCC', 1, 0)] }));
    expect(tabStops(v.root)).toEqual([LOBBY_HOST_ID, 'AAAA', 'BBBB', 'CCCC']);
    for (const b of v.root.querySelectorAll('button')) expect(b.getAttribute('tabindex')).toBeNull();
    for (const target of [v.root, ...v.root.querySelectorAll('button')]) {
      for (const shiftKey of [false, true]) {
        const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
        target.dispatchEvent(ev);
        expect(ev.defaultPrevented).toBe(false);
      }
    }
    v.root.remove();
  });

  it('wraps Tab from the last stop to the first and Shift+Tab from the first to the last', () => {
    const v = createLobbyView(handlers());
    document.body.append(v.root);
    v.render(live({ rows: [row('AAAA', 0, 3), row('BBBB', 3, 20)] }));
    const [a, b] = [...v.root.querySelectorAll<HTMLButtonElement>('.onlineLobbyJoin')];
    const host = v.root.querySelector<HTMLButtonElement>(`#${LOBBY_HOST_ID}`);
    const tab = (shiftKey: boolean): KeyboardEvent => {
      const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
      document.activeElement?.dispatchEvent(ev);
      return ev;
    };
    b?.focus();
    expect(tab(false).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(host);
    expect(tab(true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(b);
    a?.focus();
    expect(tab(false).defaultPrevented).toBe(false);
    expect(tab(true).defaultPrevented).toBe(false);
    v.root.remove();
  });

  it('keeps focus on the same Join row across a refresh, and wraps from the refreshed last row', () => {
    const v = createLobbyView(handlers());
    document.body.append(v.root);
    const rows = [row('AAAA', 0, 3), row('BBBB', 3, 20)];
    v.render(live({ rows }));
    v.root.querySelector<HTMLButtonElement>('button[data-code="BBBB"]')?.focus();
    v.render(live({ rows: [...rows] }));
    const again = v.root.querySelector<HTMLButtonElement>('button[data-code="BBBB"]');
    expect(document.activeElement).toBe(again);
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(v.root.querySelector(`#${LOBBY_HOST_ID}`));
    // The focused row vanishes: focus moves to a live stop in the panel instead of dropping to the page.
    v.root.querySelector<HTMLButtonElement>('button[data-code="AAAA"]')?.focus();
    v.render(live({ rows: [row('BBBB', 3, 20)] }));
    expect(v.root.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(document.body);
    v.root.remove();
  });

  it('embedded beside Back: order is Host, rows, Back and the panel leaves the wrap to the screen', () => {
    const v = createLobbyView(handlers());
    const back = document.createElement('button');
    back.id = 'quickBack';
    const screen = document.createElement('div');
    screen.append(v.root, back);
    document.body.append(screen);
    v.render(live({ rows: [row('AAAA', 0, 3)] }));
    expect(tabStops(screen)).toEqual([LOBBY_HOST_ID, 'AAAA', 'quickBack']);
    v.root.querySelector<HTMLButtonElement>('.onlineLobbyJoin')?.focus();
    const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.activeElement?.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
    screen.remove();
  });

  it('marks aging rows faded with an Old label, and only when the clock is given', () => {
    const v = createLobbyView(handlers());
    const s = live({ rows: [row('AAAA', 0, 3), { ...row('BBBB', 3, 20), ageSec: LOBBY_AGING_SEC }], rowsAtMs: 1000 });
    v.render(s, 1000);
    expect([...v.root.querySelectorAll('.onlineLobbyOld')].length).toBe(1);
    expect(v.root.querySelector('.onlineLobbyOld .onlineLobbyAge')?.textContent).toBe('Old');
    v.render(s);
    expect(v.root.querySelector('.onlineLobbyOld')).toBeNull();
    v.render(live({ rows: [row('AAAA', 0, 3)], rowsAtMs: 0 }), LOBBY_AGING_SEC * 1000);
    expect(v.root.querySelector('.onlineLobbyAge')?.textContent).toBe('Old');
  });

  it('swaps Host for Cancel in the tab order and drops Join from it while hosting or joining', () => {
    const v = createLobbyView(handlers());
    v.render(live({ rows: [row('AAAA', 0, 3)], hosted: { code: 'ZZZZ', expiresMs: 1, peerJoined: false, private: false } }));
    expect(tabStops(v.root)).toEqual([LOBBY_CANCEL_ID]);
    v.render(live({ rows: [row('AAAA', 0, 3)], joining: 'AAAA' }));
    expect(tabStops(v.root)).toEqual([LOBBY_HOST_ID]);
    v.render(live({ rows: [row('AAAA', 0, 3)] }));
    expect(tabStops(v.root)).toEqual([LOBBY_HOST_ID, 'AAAA']);
    v.render(initialLobbyState());
    expect(tabStops(v.root)).toEqual([]);
  });

  it('a refused name points at the field on this screen, not at Settings', () => {
    const v = createLobbyView(handlers());
    v.render(live({ issue: 'name-rejected' }));
    expect(v.root.textContent).toContain('Change it under Your name.');
    expect(v.root.textContent).not.toContain('Settings');
  });

  it('player-facing text never contains banned words across every state', () => {
    const issues: LobbyIssue[] = ['name-rejected', 'no-room', 'room-full', 'rate-limited', 'full', 'already-open'];
    const hosted = { code: 'ZZZZ', expiresMs: 1, peerJoined: false, private: false };
    const states: LobbyState[] = [
      initialLobbyState(),
      live({ mismatch: 'protocol' }),
      { ...initialLobbyState(), connected: true },
      live({ joining: 'AAAA', rows: [row('AAAA', 0, 3)] }),
      live({ expired: true }),
      live({ opening: true }),
      live({ hosted }),
      live({ hosted: { ...hosted, peerJoined: true } }),
      live({ rows: LOBBY_ELEMENTS.map((_, i) => row(`R${String(i)}`, i, 1 + i * 8)) }),
      ...issues.map((issue) => live({ issue })),
    ];
    const v = createLobbyView(handlers());
    expect(v.root.textContent).not.toMatch(FORBIDDEN);
    for (const s of states) {
      v.render(s);
      expect(v.root.textContent).not.toMatch(FORBIDDEN);
      for (const b of v.root.querySelectorAll('[aria-label]')) expect(b.getAttribute('aria-label')).not.toMatch(FORBIDDEN);
    }
    for (const name of [...LOBBY_ELEMENTS, 'Unknown']) expect(name).not.toMatch(FORBIDDEN);
  });

  it('shows the formatted share code only on my own private game', () => {
    const v = createLobbyView(handlers());
    const code = (): HTMLElement => {
      const c = v.root.querySelector<HTMLElement>('#lobbyCode');
      if (!c) throw new Error('no code line');
      return c;
    };
    v.render(live());
    expect(code().hidden).toBe(true);
    v.render(live({ hosted: { code: 'ABC234', expiresMs: 1, peerJoined: false, private: false } }));
    expect(code().hidden).toBe(true);
    expect(v.root.textContent).not.toContain('ABC');
    v.render(live({ hosted: { code: 'ABC234', expiresMs: 1, peerJoined: false, private: true } }));
    expect(code().hidden).toBe(false);
    expect(code().textContent).toBe('Game code: ABC 234');
    expect(code().textContent).not.toMatch(FORBIDDEN);
    v.render(live());
    expect(code().hidden).toBe(true);
  });
});
