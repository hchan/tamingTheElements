// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { JOIN_IN_ID } from './join-in-screen';
import { ARCADE_CHANGE_ID, ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import { ARCADE_KEYS_HINT_ID, keysHint } from './arcade-keys-hint';
import { FIGHT_OVER_EVENT } from '../platform/battle-window-events';
import { codeLabel, DEFAULT_BINDINGS, getBindings, SF_PRESET_BINDINGS, setBindings } from '../platform/input/bindings';
import { playerOneForLocalTwo } from '../input/local-two';
import { arcadeVersusScreen, mountArcade, unmountArcade } from './arcade-versus';
import { flush } from './flow-kit';
import { ctx, deps, h, installArcadeHooks, lastOpts, result, setSel, submit } from './arcade-versus-test-helpers';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());
vi.mock('./download', async () => (await import('./arcade-versus-test-helpers')).downloadMock());
vi.mock('../fx/victory-still', async (orig) => (await import('./arcade-versus-test-helpers')).fxMock(orig));
vi.mock('../fx/ko-fallback', async (orig) => (await import('./arcade-versus-test-helpers')).fxMock(orig));
vi.mock('../fx/ko-still', async (orig) => (await import('./arcade-versus-test-helpers')).fxMock(orig));
vi.mock('../fx/ko-collapse', async (orig) => (await import('./arcade-versus-test-helpers')).fxMock(orig));

installArcadeHooks();

describe('arcade versus screen: key hint, join-in, errors and mounting', () => {
  it('the key hint has a solid backing and text of at least 14px, so it reads over any floor', () => {
    const p = keysHint(5000);
    expect(Number.parseFloat(p.style.fontSize)).toBeGreaterThanOrEqual(14);
    const bg = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(p.style.backgroundColor);
    expect(bg).not.toBeNull();
    expect(Number(bg?.[4] ?? 1)).toBeGreaterThanOrEqual(0.8);
  });

  it('the key hint is compact: one short line per player, core keys only, so it stays small at the Smallest display size', () => {
    const p = keysHint(5000);
    const lines = [...p.querySelectorAll('span')].map((s) => s.textContent);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Player 1: /);
    expect(lines[1]).toMatch(/^Player 2: I J K L move, U attack/);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(110);
    expect(p.textContent).not.toMatch(/weather|charge|cleanse|\(hold\)|second attack/);
  });

  it('the key hint stands under the top HUD, stays hidden under the FIGHT! banner and fades out a few seconds after it', () => {
    vi.useFakeTimers();
    try {
      const p = keysHint(5000);
      expect(p.style.top).toMatch(/\* 0\.25\)$/); // a quarter of the way down the picture
      expect(p.style.visibility).toBe('hidden');
      vi.advanceTimersByTime(6000);
      expect(p.style.visibility).toBe('hidden'); // fallback is later than that
      window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
      expect(p.style.visibility).toBe('');
      expect(p.style.opacity).toBe('');
      vi.advanceTimersByTime(4999);
      expect(p.style.opacity).toBe('');
      vi.advanceTimersByTime(1);
      expect(p.style.opacity).toBe('0');
    } finally {
      vi.useRealTimers();
    }
  });

  it('the key hint is revealed by FIGHT_OVER_EVENT and the listener is then removed', () => {
    vi.useFakeTimers();
    try {
      const removeSpy = vi.spyOn(window, 'removeEventListener');
      const p = keysHint(5000);
      // Before the event: the 7 s fallback timer is pending.
      expect(vi.getTimerCount()).toBe(1);
      window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
      expect(p.style.visibility).toBe('');
      expect(removeSpy.mock.calls.filter(([type]) => type === FIGHT_OVER_EVENT)).toHaveLength(1);
      // The fallback was cleared; only the fade timer and its look for a covering notice are left.
      expect(vi.getTimerCount()).toBe(2);
      // The listener is gone: a second event does not reveal a re-hidden hint.
      p.style.visibility = 'hidden';
      window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
      expect(p.style.visibility).toBe('hidden');
      vi.advanceTimersByTime(5000);
      expect(p.style.opacity).toBe('0');
      expect(vi.getTimerCount()).toBe(0);
      // Past the old 7 s fallback nothing re-reveals it.
      vi.advanceTimersByTime(10000);
      expect(p.style.visibility).toBe('hidden');
      removeSpy.mockRestore();
    } finally {
      vi.useRealTimers();
    }
  });

  it('the key hint still shows when no FIGHT! banner ever ends (fallback)', () => {
    vi.useFakeTimers();
    try {
      const p = keysHint(5000);
      vi.advanceTimersByTime(30000);
      expect(p.style.visibility).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('the two-player key sheet drops a Player 1 key that Player 2 owns, as the fight does', () => {
    setBindings({ ...DEFAULT_BINDINGS, dash: ['KeyY', 'Digit7'] });
    try {
      arcadeVersusScreen(deps()).mount(ctx.host);
      setSel('arcadeMode', 'local');
      const dash = [...ctx.host.querySelectorAll('#arcadeLocalHelp .vsKeysPlayer:first-child .vsKeyList > div')]
        .find((r) => r.querySelector('dt')?.textContent === 'Dash');
      expect(dash?.querySelector('dd')?.textContent).toBe('7');
    } finally {
      setBindings(DEFAULT_BINDINGS);
    }
  });

  it('the two-player key sheet shows the spare key a Cleanse, Run or Bench Heal got, as the fight does', () => {
    // All three sit on Player 2's keys and their default keys are taken, so each gets a spare.
    setBindings({
      ...DEFAULT_BINDINGS, cleanse: ['KeyY'], run: ['KeyN'], benchHeal: ['KeyB'],
      slot1: ['Space', 'Equal'], slot2: ['Enter', 'Backquote'], guard: ['KeyQ', 'BracketLeft'],
    });
    try {
      const fight = playerOneForLocalTwo(getBindings());
      arcadeVersusScreen(deps()).mount(ctx.host);
      setSel('arcadeMode', 'local');
      const rows = [...ctx.host.querySelectorAll('#arcadeLocalHelp .vsKeysPlayer:first-child .vsKeyList > div')];
      for (const [word, action] of [['Cleanse', 'cleanse'], ['Run', 'run'], ['Bench Heal', 'benchHeal']] as const) {
        const code = fight[action][0] ?? '';
        expect(code, word).not.toBe('');
        expect(rows.find((r) => r.querySelector('dt')?.textContent === word)?.querySelector('dd')?.textContent, word).toBe(codeLabel(code));
      }
    } finally {
      setBindings(DEFAULT_BINDINGS);
    }
  });

  it('the two-player key sheet says which Player 1 keys are off because Player 2 uses them', () => {
    setBindings({ ...DEFAULT_BINDINGS, dash: ['KeyY', 'Digit7'], slot1: ['KeyJ', 'Space'], slot2: ['Comma', 'Enter'] });
    try {
      arcadeVersusScreen(deps()).mount(ctx.host);
      setSel('arcadeMode', 'local');
      expect(ctx.host.querySelector('#arcadeLocalHelp > summary')?.textContent).toBe('Keys for two players (some Player 1 keys are off)');
      expect(ctx.host.querySelector('#arcadeLocalHelp #arcadeKeysLost')?.textContent).toBe(
        'Off for Player 1 in this mode, because Player 2 uses them: J, Comma, Y.',
      );
    } finally {
      setBindings(DEFAULT_BINDINGS);
    }
  });

  it('with no key shared the two-player key sheet says nothing about it', () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    setSel('arcadeMode', 'local');
    expect(ctx.host.querySelector('#arcadeLocalHelp > summary')?.textContent).toBe('Keys for two players');
    expect(ctx.host.querySelector('#arcadeKeysLost')).toBeNull();
  });

  it('the two-player first-fight card names the keys Player 1 has in this mode, not ones Player 2 took', async () => {
    window.localStorage.clear();
    setBindings(SF_PRESET_BINDINGS);
    try {
      arcadeVersusScreen(deps()).mount(ctx.host);
      setSel('arcadeMode', 'local');
      submit();
      await flush();
      const card = ctx.host.querySelector('#firstRunHint')?.textContent ?? '';
      expect(card).toContain('Dash 7');
      expect(card).not.toContain('Dash L');
      // Raised clear of Player 2's action bar (tests/repo/first-run-hint-css.test.ts).
      expect(ctx.host.querySelector('#firstRunHint')?.classList.contains('firstRunTwo')).toBe(true);
    } finally {
      setBindings(DEFAULT_BINDINGS);
      window.localStorage.clear();
    }
  });

  it('the two-player first-fight card is one line even in a 1080px window, the one-player card keeps its lines', async () => {
    const was = window.innerHeight;
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1080 });
    try {
      for (const [mode, lines] of [['local', 1], ['ai', 4]] as const) {
        window.localStorage.clear();
        arcadeVersusScreen(deps()).mount(ctx.host);
        setSel('arcadeMode', mode);
        submit();
        await flush();
        expect(ctx.host.querySelectorAll('#firstRunHint p'), mode).toHaveLength(lines);
        ctx.host.replaceChildren();
      }
    } finally {
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: was });
      window.localStorage.clear();
    }
  });

  it('local two-player: key hint, player headings and summaries', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    setSel('arcadeMode', 'local');
    submit();
    await flush();
    expect(ctx.host.querySelector(`#${ARCADE_KEYS_HINT_ID}`)?.textContent.length).toBeGreaterThan(10);
    lastOpts().onResult(result({ pick: { local: true, player: 'sindarosa', enemy: 'pax', level: 'normal' } as never, outcome: 'lose' }));
    expect(ctx.host.querySelector('#arcadeResults h1')?.textContent).toBe('Player 2 wins!');
    expect(ctx.host.textContent).toContain('Player 1: Sindarosa (fire). Player 2: Pax (earth).');
    (ctx.host.querySelector(`#${ARCADE_REMATCH_ID}`) as HTMLElement).click();
    await flush();
    lastOpts().onResult(
      result({ pick: { local: true, player: 'sindarosa', enemy: 'pax' } as never, outcome: 'win', heroes: [{ race: 'sindarosa', team: 0, pct: 10 }, { race: 'pax', team: 1, pct: 20 }] as never }),
    );
    expect(ctx.host.querySelector('#arcadeResults h1')?.textContent).toBe('Player 1 wins!');
    expect(ctx.host.textContent).toContain("P1: Sindarosa (fire) 10% left. P2: Pax (earth) 20% left.");
  });

  it('leaving a two-player battle mid-round takes the key hint off the window', async () => {
    const screen = arcadeVersusScreen(deps());
    screen.mount(ctx.host);
    setSel('arcadeMode', 'local');
    submit();
    await flush();
    const hint = ctx.host.querySelector<HTMLElement>(`#${ARCADE_KEYS_HINT_ID}`);
    screen.unmount();
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    expect(hint?.style.visibility).toBe('hidden');
  });

  it('builds the picked team and rematches with the same pick', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    setSel('arcadeSize', '3');
    setSel('arcadeLevel', 'hard');
    submit();
    await flush();
    const first = h.launches[0]?.pick as { level: string; partner?: string; partner2?: string };
    expect(first.level).toBe('hard');
    expect(first.partner).toEqual(expect.any(String));
    expect(first.partner2).toEqual(expect.any(String));
    lastOpts().onResult(result());
    (ctx.host.querySelector(`#${ARCADE_REMATCH_ID}`) as HTMLElement).click();
    await flush();
    expect(h.launches[1]?.pick).toEqual(first);
    // The click event must not leak in as the seed (it would become seed 0 in arcadeSetup).
    expect(typeof h.launches[1]?.seed).toBe('number');
    // The picker re-reads the remembered pick on "Change fighters" (happy-dom does not honour option.selected, so
    // the restored select values are covered by the e2e specs, not here).
    lastOpts().onResult(result());
    (ctx.host.querySelector(`#${ARCADE_CHANGE_ID}`) as HTMLElement).click();
    expect(ctx.host.querySelector('#arcadePick')).not.toBeNull();
  });

  it('results: a second player joins in with J, picks a hero, and the rematch is two-player', async () => {
    arcadeVersusScreen(deps()).mount(ctx.host);
    submit();
    await flush();
    lastOpts().onResult(result());
    expect(ctx.host.textContent).toContain('Press to join in');
    // Beside the winner's picture, not on it.
    expect(ctx.host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`)?.style.left).toBe('2%');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
    expect(ctx.host.textContent).toContain('Pick your hero');
    (ctx.host.querySelector(`#${JOIN_IN_ID} button`) as HTMLElement).click();
    await flush();
    expect(h.launches).toHaveLength(2);
    expect(h.launches[1]?.pick).toMatchObject({ local: true });
    expect(ctx.host.querySelector(`#${JOIN_IN_ID}`)).toBeNull();
  });

  it('unmounting on the results screen drops the join-in key listener', async () => {
    const screen = arcadeVersusScreen(deps());
    screen.mount(ctx.host);
    submit();
    await flush();
    lastOpts().onResult(result());
    expect(ctx.host.textContent).toContain('Press to join in');
    screen.unmount();
    const press = (key: string): boolean => {
      const ev = new KeyboardEvent('keydown', { key, cancelable: true });
      document.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    // J is the leak's tell. (Escape is not asserted: earlier tests in this file leave their own screens mounted,
    // and those still preventDefault Escape.)
    expect(press('j')).toBe(false);
    expect(ctx.host.textContent).not.toContain('Pick your hero');
  });

  it('a stale Phaser import is ignored after unmount', async () => {
    const screen = arcadeVersusScreen(deps());
    screen.mount(ctx.host);
    submit();
    screen.unmount();
    await flush();
    expect(h.created).toHaveLength(0);
    expect(ctx.host.querySelector('#battle')).toBeNull();
  });

  it('shows an error screen when the launch builder throws', async () => {
    arcadeVersusScreen(
      deps({
        now: () => {
          throw new Error('boom');
        },
      }),
    ).mount(ctx.host);
    submit();
    await flush();
    expect(ctx.host.querySelector('[role=alert]')?.textContent).toContain('The battle could not start');
    expect(ctx.host.querySelector('[role=alert]')?.getAttribute('data-cause')).toBe('boom');
  });

  it('stringifies a non-Error failure', async () => {
    arcadeVersusScreen(
      deps({
        now: () => {
          // eslint-disable-next-line @typescript-eslint/only-throw-error -- test rejects with a non-Error value on purpose
          throw 'plain';
        },
      }),
    ).mount(ctx.host);
    submit();
    await flush();
    expect(ctx.host.querySelector('[role=alert]')?.getAttribute('data-cause')).toBe('plain');
  });

  it('mountArcade replaces the live instance; unmountArcade clears it', () => {
    mountArcade(ctx.host, deps());
    mountArcade(ctx.host, deps());
    expect(ctx.host.querySelectorAll('#arcadePick')).toHaveLength(1);
    unmountArcade();
    expect(ctx.host.querySelector('#arcadePick')).toBeNull();
    unmountArcade();
  });

  it('mountArcade builds browser deps by default', () => {
    mountArcade(ctx.host);
    expect(ctx.host.querySelector('#arcadePick')).not.toBeNull();
  });
});
