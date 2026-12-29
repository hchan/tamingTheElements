import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS, HERO_STYLE, characterId, type RenderView } from '@core/index';
import { setBindings, DEFAULT_BINDINGS, getBindings } from '../platform/input/bindings';
import { RANGED } from '../../core';
import { MIN_KEY_HOLD_MS, TOUCH, isMeleeRace, setTouchText, touchButton, touchButtons, touchKeyLabel, touchStatus } from './touch-controls';

type Listener = (e: { pointerId: number; preventDefault: () => void; key?: string; repeat?: boolean; stopPropagation?: () => void }) => void;

/** A minimal button: the module only sets fields, adds listeners and captures the pointer. */
function fakeButton(): Record<string, unknown> {
  const listeners = new Map<string, Listener>();
  const attrs: Record<string, string> = {};
  return {
    style: {},
    className: '',
    textContent: '',
    listeners,
    addEventListener: (t: string, f: Listener) => listeners.set(t, f),
    setPointerCapture: vi.fn(),
    attrs,
    setAttribute: (k: string, v: string) => { attrs[k] = v; },
  };
}

type FakeBtn = { listeners: Map<string, Listener>; setPointerCapture: ReturnType<typeof vi.fn>; textContent: string; attrs: Record<string, string> };
/** touchButton as the fakeButton shape. */
const btn = (label: Parameters<typeof touchButton>[0]): FakeBtn => touchButton(label) as unknown as FakeBtn;
/** A partial view as a RenderView. */
const viewOf = (partial: object): RenderView => partial as unknown as RenderView;

function stubDom(coarse: boolean): { sent: string[] } {
  const sent: string[] = [];
  vi.stubGlobal('document', { createElement: fakeButton });
  vi.stubGlobal('matchMedia', () => ({ matches: coarse }));
  vi.stubGlobal('KeyboardEvent', class { constructor(readonly type: string, readonly init: { code: string }) {} });
  vi.stubGlobal('window', { dispatchEvent: (e: { type: string; init: { code: string } }) => sent.push(`${e.type}:${e.init.code}`) });
  return { sent };
}

afterEach(() => {
  vi.unstubAllGlobals();
  setBindings(DEFAULT_BINDINGS);
});

describe('touch controls', () => {
  it('builds 9, 10 or 11 buttons (Trap, Element, Cleanse then Run last) for 1, 2 or 3 heroes a side, in the TOUCH order, with Arcade ids', () => {
    stubDom(true);
    expect(TOUCH).toHaveLength(11);
    for (const n of [1, 2, 3] as const) expect(touchButtons(n)).toHaveLength(n + 8);
    const b = touchButtons(3);
    expect(b.map((x) => x.id)).toEqual(TOUCH.map((l) => `arcade${l}`));
    expect(b[6]?.textContent).toBe('0\nTag 2');
    expect(b[7]?.textContent).toBe('3\nTrap');
    expect(b[8]?.textContent).toBe('-\nElement');
    expect(b[9]?.textContent).toBe('=\nCleanse');
    expect(b[10]?.id).toBe('arcadeRun');
    expect(b.every((x) => x.tabIndex !== -1)).toBe(true);
  });

  it('is a transparent overlay: class only, no inline layout', () => {
    stubDom(true);
    expect(touchButton('Dash').className).toContain('touchBtn');
  });

  it('holds the bound key while the finger is down and releases it once', () => {
    const { sent } = stubDom(true);
    const b = btn('Super');
    const down = b.listeners.get('pointerdown');
    const e = { pointerId: 7, preventDefault: vi.fn() };
    down?.(e);
    down?.(e);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatch(/^keydown:/);
    expect(b.setPointerCapture).toHaveBeenCalledWith(7);
    b.listeners.get('pointerup')?.(e);
    b.listeners.get('lostpointercapture')?.(e);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatch(/^keyup:/);
  });
});

describe('keyboard activation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const key = (k: string, repeat = false) => ({ pointerId: 0, key: k, repeat, preventDefault: vi.fn(), stopPropagation: vi.fn() });
  it('Enter or Space holds the bound key like a finger and releases it on keyup, ignoring auto-repeat', () => {
    for (const k of ['Enter', ' ']) {
      const { sent } = stubDom(true);
      const b = btn('Dash');
      const e = key(k);
      b.listeners.get('keydown')?.(e);
      b.listeners.get('keydown')?.(key(k, true));
      expect(sent).toEqual([`keydown:${String(getBindings().dash[0])}`]);
      expect(e.preventDefault).toHaveBeenCalled();
      expect(e.stopPropagation).toHaveBeenCalled();
      b.listeners.get('keyup')?.(key(k));
      // A quick tap is held for at least MIN_KEY_HOLD_MS, so the sim sees the key down for a few ticks.
      expect(sent).toEqual([`keydown:${String(getBindings().dash[0])}`]);
      vi.advanceTimersByTime(MIN_KEY_HOLD_MS - 1);
      expect(sent).toEqual([`keydown:${String(getBindings().dash[0])}`]);
      vi.advanceTimersByTime(1);
      expect(sent).toEqual([`keydown:${String(getBindings().dash[0])}`, `keyup:${String(getBindings().dash[0])}`]);
    }
  });
  it('a finger and a key hold the action separately: letting go of one does not release the other', () => {
    const { sent } = stubDom(true);
    const b = btn('Dash');
    const code = String(getBindings().dash[0]);
    b.listeners.get('pointerdown')?.({ pointerId: 1, preventDefault: vi.fn() });
    b.listeners.get('keydown')?.(key('Enter'));
    vi.advanceTimersByTime(500);
    b.listeners.get('keyup')?.(key('Enter'));
    expect(sent).toEqual([`keydown:${code}`]);
    b.listeners.get('pointerup')?.(key(''));
    expect(sent).toEqual([`keydown:${code}`, `keyup:${code}`]);
  });
  it('ignores other keys and releases on blur', () => {
    const { sent } = stubDom(true);
    const b = btn('Guard');
    b.listeners.get('keydown')?.(key('a'));
    expect(sent).toEqual([]);
    b.listeners.get('keydown')?.(key('Enter'));
    b.listeners.get('blur')?.(key(''));
    expect(sent).toEqual([`keydown:${String(getBindings().guard[0])}`, `keyup:${String(getBindings().guard[0])}`]);
  });
});

describe('numbered action row', () => {
  it('labels each button with its key number, Charge 8, Trap 3 to Dash 7, Tag 9 and 0', () => {
    stubDom(true);
    expect(touchButtons(3).map((b) => b.textContent)).toEqual(['5\nSuper', '6\nGuard', '7\nDash', '4\nWeather', '8\nCharge', '9\nTag', '0\nTag 2', '3\nTrap', '-\nElement', '=\nCleanse', '`\nRun']);
  });

  it('Element wears the - key (after 0) and follows a rebinding', () => {
    stubDom(true);
    expect(touchKeyLabel('Element')).toBe('-');
    setBindings({ ...DEFAULT_BINDINGS, elemental: ['KeyB'] });
    expect(touchKeyLabel('Element')).toBe('B');
    setBindings({ ...DEFAULT_BINDINGS, elemental: [] });
    expect(touchKeyLabel('Element')).toBe('');
  });

  it('reads the Element state as on, seconds left or ready, blank for a hero without one', () => {
    const view = (tick: number, e?: { readyTick: number; activeUntil: number }) => viewOf({
      arcade: () => undefined,
      actionBar: () => ({ tick, elemental: e && { name: 'Gale', kind: 4, cooldownTicks: 1750, ...e } }),
    });
    expect(touchStatus('Element', view(100, { readyTick: 1850, activeUntil: 350 }))).toBe('on');
    expect(touchStatus('Element', view(400, { readyTick: 1850, activeUntil: 350 }))).toBe('29s');
    expect(touchStatus('Element', view(1850, { readyTick: 1850, activeUntil: 350 }))).toBe('ready');
    expect(touchStatus('Element', view(100))).toBe('');
  });

  it('leaves Charge out when no hero is melee, keeps the other numbers and closes the gap in the layout', () => {
    stubDom(true);
    const b = touchButtons(2, [false, false]);
    expect(b.map((x) => x.textContent)).toEqual(['5\nSuper', '6\nGuard', '7\nDash', '4\nWeather', '9\nTag', '3\nTrap', '-\nElement', '=\nCleanse', '`\nRun']);
    expect(touchButtons(2, [false, true])).toHaveLength(10);
    expect(touchButtons(1)).toHaveLength(9);
  });

  it('an unbound action wears no key, never a number another action answers to', () => {
    stubDom(true);
    setBindings({ ...DEFAULT_BINDINGS, super: [], guard: [], dash: [], weather: [], charge: [], trap: [], slot3: [], slot4: [] });
    for (const l of ['Super', 'Guard', 'Dash', 'Weather', 'Charge', 'Trap', 'Tag', 'Tag2'] as const) expect(touchKeyLabel(l), l).toBe('');
  });

  it('shows the first key when the number key is rebound away', () => {
    stubDom(true);
    setBindings({ ...DEFAULT_BINDINGS, weather: ['KeyT'] });
    expect(touchKeyLabel('Weather')).toBe('T');
    expect(touchKeyLabel('Dash')).toBe('7');
  });

  it('puts the state in words on a second line and in the accessible name', () => {
    stubDom(false);
    const b = btn('Super');
    setTouchText(b as never, 'Super', '40%');
    expect(b.textContent).toBe('5\nSuper\n40%');
    expect(b.attrs['aria-label']).toBe('5 Super, 40%');
    setTouchText(b as never, 'Super');
    expect(b.textContent).toBe('5\nSuper');
  });

  it('reads ready or a percentage for Super and Weather and the swap cooldown for Tag', () => {
    const view = (meter: number, charge: number, tick: number, ready: number) => viewOf({
      arcade: () => ({ meter: [meter, 0], weatherCharge: [charge, 0] }),
      actionBar: () => ({ tick, swapReadyTick: ready }),
    });
    expect(touchStatus('Super', view(1000, 0, 0, 0))).toBe('ready');
    expect(touchStatus('Super', view(250, 0, 0, 0))).toBe('25%');
    expect(touchStatus('Weather', view(0, 500, 0, 0))).toBe('50%');
    expect(touchStatus('Weather', view(0, 1000, 0, 0))).toBe('ready');
    expect(touchStatus('Tag', view(0, 0, 100, 175))).toBe('2s');
    expect(touchStatus('Tag2', view(0, 0, 100, 100))).toBe('ready');
  });

  it('reads the Dash and Charge cooldowns in seconds and the Guard meter in words; blank for a ranged Charge or no hero', () => {
    const view = (dash: number, charge: number, guard: number, guarding: boolean, id = 2) => viewOf({
      arcade: () => ({ active: () => id, dashIn: () => dash, chargeIn: () => charge, guard: () => guard, guarding: () => guarding }),
    });
    expect(touchStatus('Dash', view(0, 0, 1000, false))).toBe('ready');
    expect(touchStatus('Dash', view(30, 0, 1000, false))).toBe('1s');
    expect(touchStatus('Charge', view(0, 120, 1000, false))).toBe('3s');
    expect(touchStatus('Charge', view(0, 0, 1000, false))).toBe('ready');
    expect(touchStatus('Charge', view(0, -1, 1000, false))).toBe('');
    expect(touchStatus('Guard', view(0, 0, 1000, false))).toBe('ready');
    expect(touchStatus('Guard', view(0, 0, 400, false))).toBe('40%');
    expect(touchStatus('Guard', view(0, 0, 400, true))).toBe('guarding');
    expect(touchStatus('Dash', view(0, 0, 1000, false, -1))).toBe('');
    expect(touchStatus('Dash', viewOf({ arcade: () => undefined }))).toBe('');
  });

  it('classifies a race as melee by HERO_STYLE, like the sim does for Charge (roster WP 0.4: Rokcore ranged, Wispera melee)', () => {
    expect(isMeleeRace('rokcore' as never)).toBe(false);
    expect(isMeleeRace('sindarosa' as never)).toBe(false);
    expect(isMeleeRace('wispera' as never)).toBe(true);
    expect(isMeleeRace('pax' as never)).toBe(true);
    for (const [id, style] of Object.entries(HERO_STYLE)) expect(isMeleeRace(characterId(id)), id).toBe(style === 'melee');
  });

  it('isMeleeRace is exactly the sim RANGED split for every id, so the Run label and the Charge button never disagree', () => {
    for (const c of CHARACTERS) expect(isMeleeRace(c.id), c.id).toBe(RANGED[CHARACTERS.indexOf(c)] === 0);
  });

  it('names the Run button for the hero (Run Away ranged, Run Towards melee) and reads on, seconds or ready', () => {
    const view = (tick: number, run?: { away: boolean; readyTick: number; activeUntil: number }) => viewOf({ arcade: () => undefined, actionBar: () => ({ tick, run }) });
    const run = { away: true, readyTick: 700, activeUntil: 350 };
    expect(touchStatus('Run', view(100, run))).toBe('on');
    expect(touchStatus('Run', view(400, run))).toBe('6s');
    expect(touchStatus('Run', view(700, run))).toBe('ready');
    expect(touchStatus('Run', view(100))).toBe('');
    stubDom(true);
    const b = btn('Run');
    expect(b.textContent).toBe('`\nRun');
    setTouchText(b as never, 'Run', '3s', true);
    expect(b.attrs['aria-label']).toBe('` Run Away, 3s');
    setTouchText(b as never, 'Run', 'ready', false);
    expect(b.attrs['aria-label']).toBe('` Run Towards, ready');
  });
});
