import { describe, expect, it, vi } from 'vitest';
import { JOIN_IN_ID, JOIN_KEY, JOIN_IN_TOP_PCT, TIMER_BAND_BOTTOM, canJoinIn, joinInKeyEvent, joinedPick, mountJoinIn } from './join-in-screen';
import { DEFAULT_PICK, VOID_BOSS } from './arcade-pick';
import { JOIN_IN_START } from './join-in-model';
import { setCutBand } from '../hud/cut-numbers';
import { DEFAULT_BINDINGS, SF_PRESET_BINDINGS, setBindings } from '../platform/input/bindings';

describe('join-in screen', () => {
  it('offers join only in a 1v1 against the AI', () => {
    expect(canJoinIn(DEFAULT_PICK)).toBe(true);
    expect(canJoinIn({ ...DEFAULT_PICK, local: true })).toBe(false);
    expect(canJoinIn({ ...DEFAULT_PICK, partner: DEFAULT_PICK.enemy })).toBe(false);
    expect(canJoinIn({ ...DEFAULT_PICK, enemy: VOID_BOSS })).toBe(false);
  });
  it('puts the human on the AI side', () => {
    const p = joinedPick(DEFAULT_PICK, DEFAULT_PICK.player);
    expect(p).toMatchObject({ local: true, enemy: DEFAULT_PICK.player, player: DEFAULT_PICK.player, enemyBench: [] });
  });
  it('maps keys', () => {
    expect(joinInKeyEvent({ phase: 'open', hero: null }, JOIN_KEY.toUpperCase())).toEqual({ type: 'press' });
    expect(joinInKeyEvent(JOIN_IN_START, JOIN_KEY)).toBeNull();
    expect(joinInKeyEvent({ phase: 'picking', hero: null }, 'Escape')).toEqual({ type: 'cancel' });
  });
  it('key, pick button, then onJoin once; dispose removes the overlay', () => {
    const host = document.createElement('div');
    const onJoin = vi.fn();
    const off = mountJoinIn(host, [DEFAULT_PICK.player, DEFAULT_PICK.enemy], (h) => h, onJoin);
    expect(host.textContent).toContain('Press to join in');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: JOIN_KEY }));
    expect(host.textContent).toContain('Pick your hero');
    host.querySelectorAll('button')[1]?.click();
    expect(onJoin).toHaveBeenCalledWith(DEFAULT_PICK.enemy);
    off();
    expect(host.querySelector(`#${JOIN_IN_ID}`)).toBeNull();
    const late = new KeyboardEvent('keydown', { key: JOIN_KEY, cancelable: true });
    document.dispatchEvent(late);
    expect(host.querySelector(`#${JOIN_IN_ID}`)).toBeNull();
    expect(onJoin).toHaveBeenCalledTimes(1);
    expect(late.defaultPrevented).toBe(false);
    // The leaked handler would be inert (model is in fightEnd), so assert the removal itself.
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const off2 = mountJoinIn(document.createElement('div'), [DEFAULT_PICK.player], (h) => h, vi.fn());
    const handler = add.mock.calls.find((c) => c[0] === 'keydown')?.[1];
    expect(handler).toBeTypeOf('function');
    expect(remove).not.toHaveBeenCalledWith('keydown', handler);
    off2();
    expect(remove).toHaveBeenCalledWith('keydown', handler);
    add.mockRestore();
    remove.mockRestore();
  });
  it('hides the prompt while the super cut-in band is on its rows, and brings it back', () => {
    const host = document.createElement('div');
    const off = mountJoinIn(host, [DEFAULT_PICK.player], (h) => h, vi.fn());
    const root = (): string => host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`)?.style.visibility ?? 'gone';
    const registry = { set: (): void => undefined };
    const top = (JOIN_IN_TOP_PCT / 100) * 720;
    setCutBand(registry, { top: top + 16, bottom: top + 182 }); // the high slot
    expect(root()).toBe('hidden');
    setCutBand(registry, undefined);
    expect(root()).toBe('');
    setCutBand(registry, { top: 360, bottom: 520 }); // a lower slot leaves it alone
    expect(root()).toBe('');
    setCutBand(registry, { top: top + 16, bottom: top + 182 });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: JOIN_KEY })); // the hero picker stays usable over the band
    expect(root()).toBe('');
    setCutBand(registry, undefined);
    off();
  });
  it('draws the prompt on the shared hint plate (plate, bone text, outline)', () => {
    const host = document.createElement('div');
    const off = mountJoinIn(host, [DEFAULT_PICK.player], (h) => h, vi.fn());
    const css = host.querySelector<HTMLElement>('#joinIn')?.style.cssText ?? '';
    expect(css).toContain('background');
    expect(css).toContain('text-shadow');
    expect(css).not.toMatch(/(^|;\s*)color:\s*(#fff|white|rgb\(255, 255, 255\))/);
    off();
  });
  it('on the results page sits in the left margin, clear of the winner picture and names in the middle', () => {
    const host = document.createElement('div');
    const off = mountJoinIn(host, [DEFAULT_PICK.player], (h) => h, vi.fn(), 'results');
    const s = host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`)?.style;
    // The winner's column (name first, then the picture) starts about 27 percent across the 1280x720 results panel.
    expect(parseFloat(s?.left ?? '50') + parseFloat(s?.width ?? '100')).toBeLessThanOrEqual(26);
    expect(s?.transform ?? '').toBe('');
    // Top strip, beside the centred ribbon: a draw's left portrait starts about 70 px down and 22 percent across.
    expect(s?.top).toBe('8px');
    off();
  });
  it('sits below the round timer band, not over it', () => {
    const host = document.createElement('div');
    const off = mountJoinIn(host, [DEFAULT_PICK.player], (h) => h, vi.fn());
    const top = parseFloat(host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`)?.style.top ?? '0');
    expect((top / 100) * 720).toBeGreaterThanOrEqual(TIMER_BAND_BOTTOM);
    expect(top).toBe(JOIN_IN_TOP_PCT);
    off();
  });
  it('keeps the waiting prompt one line tall (no paragraph margins), so it ends above the DAY / NIGHT badge', () => {
    const host = document.createElement('div');
    const off = mountJoinIn(host, [DEFAULT_PICK.player], (h) => h, vi.fn());
    expect(host.querySelector<HTMLElement>(`#${JOIN_IN_ID} p`)?.style.margin).toBe('0px');
    off();
  });
  it('never takes a key Player 1 has bound: the fighting-game layout attacks with J, so another Player 2 key joins', () => {
    setBindings(SF_PRESET_BINDINGS);
    const host = document.createElement('div');
    const off = mountJoinIn(host, [DEFAULT_PICK.player], (h) => h, vi.fn());
    try {
      expect(host.textContent).toContain('Press to join in (B)');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
      expect(host.textContent).not.toContain('Pick your hero');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'b' }));
      expect(host.textContent).toContain('Pick your hero');
    } finally {
      off();
      setBindings(DEFAULT_BINDINGS);
    }
  });
});
