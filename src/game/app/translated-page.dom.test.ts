// @vitest-environment happy-dom
// The browser's "Translate this page" swaps every text node for <font><font>other words</font></font> (translator-kit.ts).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isTranslated, translatePage } from '@ui/translator-kit';
import { nameBytes } from '../net/ws/lobby-protocol';
import { formatRoomCode } from '../net/ws/lobby-private';
import { initialLobbyState, type LobbyState } from '../net/ws/lobby-state';
import { watchLoadingViews } from './loading-back';
import { DEFAULT_TRAINING_PANEL } from './training-panel-model';
import { trainingPanel } from './training-panel-view';
import { createLobbyView } from './online-lobby-view';
import { createQuickView, QUICK_STATUS_ID } from './online-quick-view';
import { createChatView } from './online-chat-view';
import { bonusStageView } from './bonus-stage-view';
import { mountVsCard } from './vs-montage-play';

const noop = (): void => undefined;
const mutations = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const must = <T>(v: T | null | undefined): T => {
  if (v === null || v === undefined) throw new Error('missing');
  return v;
};
const mount = <T extends Element>(node: T): T => {
  document.body.append(node);
  return node;
};

afterEach(() => {
  document.body.replaceChildren();
  window.location.hash = '';
});

describe('a translated page while a fight downloads', () => {
  it('keeps the Back link and Escape on the loading view', async () => {
    const stop = watchLoadingViews();
    const battle = document.createElement('div');
    battle.id = 'battle';
    const heading = document.createElement('h1');
    heading.textContent = 'Loading...';
    battle.append(heading);
    mount(battle);
    await mutations();
    expect(document.querySelector('[data-loading-back]')).not.toBeNull();
    window.location.hash = '#arcade';
    stop();
    // A second watch from the start, so the Escape check compares the route the link was put up on.
    const again = watchLoadingViews();
    await mutations();
    translatePage();
    await mutations();
    expect(isTranslated(heading)).toBe(true);
    expect(document.querySelectorAll('[data-loading-back]')).toHaveLength(1);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(window.location.hash).toBe('#main');
    again();
  });
});

describe('a translated training panel', () => {
  it('leaves the rows that did not change alone when another line updates', () => {
    const p = trainingPanel({ initial: DEFAULT_TRAINING_PANEL, onChange: noop, onReset: noop });
    mount(p.root);
    translatePage();
    p.setCancel('Cancel 7');
    const rows = [...p.root.querySelectorAll('button.trainingRow')];
    expect(rows.length).toBeGreaterThan(2);
    expect(rows.map(isTranslated)).toEqual(rows.map(() => true));
    const cancel = must(p.root.querySelector('[data-row=cancel]'));
    expect(cancel.textContent).toBe('Cancel 7');
    translatePage();
    p.setCancel('Cancel 6');
    expect(cancel.textContent).toBe('Cancel 6');
  });

  it('writes a row again when its words change, and keeps its click', () => {
    const onChange = vi.fn();
    const p = trainingPanel({ initial: DEFAULT_TRAINING_PANEL, onChange, onReset: noop });
    mount(p.root);
    const toggle = must(p.root.querySelector<HTMLButtonElement>('[data-row=infiniteMeter]'));
    const before = toggle.textContent;
    translatePage();
    must(toggle.querySelector('font font')).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(toggle.textContent).not.toContain('~');
    expect(toggle.textContent).not.toBe(before);
    translatePage();
    toggle.click();
    expect(toggle.textContent).toBe(before);
  });
});

describe('a translated list of open games', () => {
  const state = (over: Partial<LobbyState> = {}): LobbyState => ({
    ...initialLobbyState(), connected: true, supported: true,
    rows: [{ code: 'ABCD', element: 1, pingHint: 40, ageSec: 0, name: nameBytes('Ann') }], ...over,
  });
  const view = (onJoin: () => void = noop) => {
    const v = createLobbyView({ host: noop, cancel: noop, join: onJoin });
    mount(v.root);
    return v;
  };

  it('does not rebuild the Join button or the status line each second', () => {
    const onJoin = vi.fn();
    const v = view(onJoin);
    v.render(state({ issue: 'full' }), 0);
    const join = must(v.root.querySelector<HTMLButtonElement>('button.onlineLobbyJoin'));
    join.focus();
    translatePage();
    v.render(state({ issue: 'full' }), 1000);
    expect(v.root.querySelector('button.onlineLobbyJoin')).toBe(join);
    expect(isTranslated(join)).toBe(true);
    expect(isTranslated(v.root.querySelector('#lobbyNote'))).toBe(true);
    must(join.querySelector('font font')).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onJoin).toHaveBeenCalledTimes(1);
    v.render(state({ issue: 'no-room' }), 2000);
    expect(v.root.querySelector('#lobbyNote')?.textContent).toBe('That game is gone. Pick another.');
  });

  it('keeps the player name and the game code as written, and translates the words around the code once', () => {
    const v = view();
    const hosted = state({ hosted: { code: 'WXYZ', private: true, peerJoined: false } as NonNullable<LobbyState['hosted']> });
    v.render(hosted, 0);
    translatePage();
    expect(v.root.querySelector('.onlineLobbyName')?.textContent).toBe('Ann');
    const code = must(v.root.querySelector('#lobbyCode'));
    expect(code.querySelector('[translate=no]')?.textContent).toBe(formatRoomCode('WXYZ'));
    expect(isTranslated(code)).toBe(true);
    v.render(hosted, 1000);
    expect(isTranslated(code)).toBe(true);
    expect(isTranslated(must(v.root.querySelector('#lobbyMine')))).toBe(true);
  });
});

describe('a translated quick match status', () => {
  it('clears a passing notice it put up, and keeps a later one', () => {
    const v = createQuickView({ find: noop, cancel: noop, ready: noop, retry: noop, reload: noop, again: noop, leave: noop, report: noop });
    mount(v.root);
    const status = must(v.root.querySelector(`#${QUICK_STATUS_ID}`));
    v.say('Waiting for the other player...');
    translatePage();
    v.unsay('Some other notice');
    expect(isTranslated(status)).toBe(true);
    v.unsay('Waiting for the other player...');
    expect(status.textContent).toBe('');
  });
});

describe('a translated chat', () => {
  it('leaves what the players typed as written', () => {
    const chat = createChatView();
    mount(chat.root);
    chat.show();
    chat.addLine('opponent', 'ca va?');
    translatePage();
    expect(chat.root.querySelector('.chat-text')?.textContent).toBe('ca va?');
    expect(isTranslated(chat.root.querySelector('.chat-who'))).toBe(true);
  });
});

describe('a translated bonus stage', () => {
  it('rewrites the clock line only when the second or the score changes', () => {
    let tick = noop;
    const { view, stop } = bonusStageView({ element: 'fire', schedule: (t) => { tick = t; return noop; }, onDone: noop });
    mount(view);
    tick();
    const status = must(view.querySelector('.bonusStatus'));
    translatePage();
    tick();
    expect(isTranslated(status)).toBe(true);
    must(view.querySelector<HTMLButtonElement>('.bonusTarget')).click();
    expect(status.textContent).toContain('score 1');
    stop();
  });
});

describe('the Versus loading card on a translated page', () => {
  it('keeps the hero names as written', () => {
    const anchor = mount(document.createElement('h1'));
    const stop = mountVsCard(anchor, { name: 'Fiara', element: 'fire', art: '' }, { name: 'Treenoc', element: 'earth', art: '' });
    translatePage();
    expect([...document.querySelectorAll('.montageName')].map((n) => n.textContent)).toEqual(['Fiara', 'Treenoc']);
    stop();
  });
});
