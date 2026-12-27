import { Cmd, type ObservationView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, type KeyEffect, rebind } from './key-map';
import { keyInput as key } from './key-input-testkit';
import { KeyboardAgent } from './keyboard-agent';
import { padBind, setPadOverrides } from '../platform/input/pad-bindings';

const view = {} as ObservationView;
function make(capturable = false, cheatsEnabled = false) {
  const effects: KeyEffect[] = [];
  const agent = new KeyboardAgent({ capturable: () => capturable, cheatsEnabled, onEffect: (e) => effects.push(e) });
  return { agent, effects };
}

describe('KeyboardAgent', () => {
  it('maps arrows and WASD to direction bits', () => {
    const { agent } = make();
    agent.handle(key('down', 'ArrowUp'));
    agent.handle(key('down', 'KeyD'));
    expect(agent.observe(view)).toBe(Cmd.up | Cmd.right);
    agent.handle(key('up', 'ArrowUp'));
    expect(agent.observe(view)).toBe(Cmd.right);
  });

  it('a tap released before the next observation still counts, once', () => {
    const { agent } = make();
    agent.handle(key('down', 'Digit9'));
    agent.handle(key('up', 'Digit9'));
    expect(agent.observe(view) & Cmd.swap1).toBe(Cmd.swap1);
    expect(agent.observe(view) & Cmd.swap1).toBe(0);
  });

  it('a blur drops a pending tap', () => {
    const { agent } = make();
    agent.handle(key('down', 'Digit9'));
    agent.releaseAll();
    expect(agent.observe(view)).toBe(0);
  });

  it('a browser shortcut on a game key sends nothing', () => {
    const { agent } = make();
    agent.handle({ ...key('down', 'KeyS'), ctrlKey: true });
    expect(agent.observe(view)).toBe(0);
    agent.handle(key('down', 'KeyS'));
    expect(agent.observe(view)).toBe(Cmd.down);
  });

  it('maps Space, Enter and digits to slots', () => {
    const { agent } = make();
    agent.handle(key('down', 'Space'));
    agent.handle(key('down', 'Enter'));
    expect(agent.observe(view)).toBe(Cmd.primary | Cmd.secondary);
    agent.handle(key('down', 'Digit9'));
    expect(agent.observe(view) & Cmd.swap1).toBe(Cmd.swap1);
  });

  it('sends capture only when capturable', () => {
    const no = make(false);
    no.agent.handle(key('down', 'KeyC'));
    expect(no.agent.observe(view)).toBe(0);
    const yes = make(true);
    yes.agent.handle(key('down', 'KeyC'));
    expect(yes.agent.observe(view)).toBe(Cmd.capture);
  });

  it('blur clears held keys', () => {
    const { agent } = make();
    agent.handle(key('down', 'KeyW'));
    agent.handle(key('blur', ''));
    expect(agent.observe(view)).toBe(0);
  });

  it('Shift-P and Ctrl-M are app effects, once per press, not commands', () => {
    const { agent, effects } = make();
    agent.handle(key('down', 'KeyP', { shiftKey: true }));
    agent.handle(key('down', 'KeyP', { shiftKey: true, repeat: true }));
    agent.handle(key('down', 'KeyM', { ctrlKey: true }));
    expect(effects).toEqual(['pause', 'mute']);
    expect(agent.observe(view)).toBe(0);
  });

  it('cheats fire only when enabled', () => {
    const off = make(false, false);
    off.agent.handle(key('down', 'KeyQ', { shiftKey: true }));
    expect(off.effects).toEqual([]);
    const on = make(false, true);
    on.agent.handle(key('down', 'KeyQ', { shiftKey: true }));
    on.agent.handle(key('down', 'KeyX', { shiftKey: true }));
    on.agent.handle(key('down', 'KeyC', { shiftKey: true }));
    expect(on.effects).toEqual(['cheatQ', 'cheatX', 'cheatC']);
    expect(on.agent.observe(view)).toBe(0);
  });

  it('rebinding moves a code between actions', () => {
    const b = rebind(DEFAULT_BINDINGS, 'slot1', ['KeyJ', 'KeyW']);
    expect(b.up).toEqual(['ArrowUp']);
    const { agent } = make();
    agent.setBindings(b);
    agent.handle(key('down', 'KeyW'));
    expect(agent.observe(view)).toBe(Cmd.primary);
  });

  it('attach wires DOM-like events and detaches', () => {
    const { agent } = make();
    const target = new EventTarget();
    const detach = agent.attach(target);
    target.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyA', shiftKey: false, ctrlKey: false, repeat: false }));
    expect(agent.observe(view)).toBe(Cmd.left);
    target.dispatchEvent(new Event('blur'));
    expect(agent.observe(view)).toBe(0);
    detach();
    target.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyA', shiftKey: false, ctrlKey: false, repeat: false }));
    expect(agent.observe(view)).toBe(0);
  });

  it('lets go of held keys when the tab is hidden with no blur (a key-up elsewhere never arrives)', () => {
    const { agent } = make();
    const target = new EventTarget();
    const detach = agent.attach(target);
    const press = (): void => { target.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyA', shiftKey: false, ctrlKey: false, repeat: false })); };
    press();
    target.dispatchEvent(new Event('visibilitychange'));
    expect(agent.observe(view)).toBe(0);
    press();
    expect(agent.observe(view)).toBe(Cmd.left);
    detach();
    target.dispatchEvent(new Event('visibilitychange'));
    expect(agent.observe(view)).toBe(Cmd.left);
  });

  it('merges gamepad commands with keys and respects capturable', () => {
    const pad = { connected: true, axes: [1, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 || i === 3 })) };
    const agent = new KeyboardAgent({ capturable: () => false, gamepad: () => pad });
    agent.handle(key('down', 'Digit2'));
    expect(agent.observe(view)).toBe(Cmd.right | Cmd.primary | Cmd.secondary);
    const yes = new KeyboardAgent({ capturable: () => true, gamepad: () => pad });
    expect(yes.observe(view) & Cmd.capture).toBe(Cmd.capture);
  });

  it('pollPad pauses once per press of Start', () => {
    const effects: KeyEffect[] = [];
    let start = false;
    const agent = new KeyboardAgent({
      capturable: () => false,
      onEffect: (e) => effects.push(e),
      gamepad: () => ({ axes: [], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 9 && start })) }),
    });
    agent.pollPad();
    start = true;
    agent.pollPad();
    agent.pollPad();
    start = false;
    agent.pollPad();
    start = true;
    agent.pollPad();
    expect(effects).toEqual(['pause', 'pause']);
  });

  it('a Start still held from the screen before does not pause the new fight', () => {
    const effects: KeyEffect[] = [];
    let start = true;
    const agent = new KeyboardAgent({
      capturable: () => false,
      onEffect: (e) => effects.push(e),
      gamepad: () => ({ axes: [], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 9 && start })) }),
    });
    agent.pollPad();
    expect(effects).toEqual([]);
    start = false;
    agent.pollPad();
    start = true;
    agent.pollPad();
    expect(effects).toEqual(['pause']);
  });

  it('releaseAll drops held keys', () => {
    const { agent } = make();
    agent.handle(key('down', 'Enter'));
    agent.releaseAll();
    expect(agent.observe(view)).toBe(0);
  });

  it('a context menu that opens releases held keys; one the canvas cancelled keeps them', () => {
    const { agent } = make();
    const target = new EventTarget();
    const detach = agent.attach(target);
    agent.handle(key('down', 'Enter'));
    const held = agent.observe(view);
    expect(held).not.toBe(0);
    const cancelled = new Event('contextmenu', { cancelable: true });
    cancelled.preventDefault();
    target.dispatchEvent(cancelled);
    expect(agent.observe(view)).toBe(held);
    target.dispatchEvent(new Event('contextmenu', { cancelable: true }));
    expect(agent.observe(view)).toBe(0);
    detach();
    agent.handle(key('down', 'Enter'));
    target.dispatchEvent(new Event('contextmenu', { cancelable: true }));
    expect(agent.observe(view)).toBe(held);
  });
});

describe('KeyboardAgent: Pause rebound to a menu button', () => {
  const effectsOf = (button: number, dialogOpen: boolean): KeyEffect[] => {
    setPadOverrides(padBind({}, 'pause', button).overrides);
    let held = false;
    const effects: KeyEffect[] = [];
    const agent = new KeyboardAgent({
      capturable: () => false,
      gamepad: () => ({ connected: true, axes: [], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held && i === button })) }),
      dialogOpen: () => dialogOpen,
      onEffect: (e) => effects.push(e),
    });
    for (held of [false, true, false]) agent.pollPad();
    setPadOverrides({});
    return effects;
  };

  it('leaves A and B to the menu keys while the pause dialog is open', () => {
    expect(effectsOf(0, true)).toEqual([]);
    expect(effectsOf(1, true)).toEqual([]);
  });

  it('still pauses with A in the fight, and Start still resumes from the dialog', () => {
    expect(effectsOf(0, false)).toEqual(['pause']);
    expect(effectsOf(9, true)).toEqual(['pause']);
  });
});

describe('KeyboardAgent: C is Snag in Arcade (QA r11)', () => {
  const snagView = (slot: number) => ({ arcade: { snagSlot: slot } }) as unknown as ObservationView;
  const arcadeAgent = () => new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true });
  it('sends the hero\'s Snag slot while C is held', () => {
    const agent = arcadeAgent();
    agent.handle(key('down', 'KeyC'));
    expect(agent.observe(snagView(1))).toBe(Cmd.secondary);
    expect(agent.observe(snagView(0))).toBe(Cmd.primary);
  });
  it('sends nothing for a hero without Snag', () => {
    const agent = arcadeAgent();
    agent.handle(key('down', 'KeyC'));
    expect(agent.observe(snagView(-1))).toBe(0);
  });
});

describe('KeyboardAgent: the Trap press edge (a full team cap is refused in words)', () => {
  const view = { arcade: { snagSlot: -1 } } as unknown as ObservationView;
  function presses(arcade: boolean): number[] {
    const seen: number[] = [];
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade, onAction: (bits) => { seen.push(bits); } });
    agent.press(Cmd.trap);
    agent.observe(view);
    agent.observe(view);
    return seen;
  }
  it('reports Trap once per press in Arcade, never in Classic', () => {
    expect(presses(true)).toEqual([Cmd.trap]);
    expect(presses(false)).toEqual([]);
  });
});
