// @vitest-environment happy-dom
import { Cmd, type ObservationView } from '@core/index';
import { installTabWrap } from '@ui/tab-wrap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog } from '../a11y/pause-dialog';
import { KeyboardAgent } from '../input/keyboard-agent';
import { createQuickView } from './online-quick-view';

/** A fight on screen: the keys are the fighter's until the player deliberately moves to a control, and never both at once. */
const view = {} as ObservationView;
const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const off of cleanups.splice(0).reverse()) off();
  document.body.replaceChildren();
});

/** The screen as the router leaves it: the Tab wrap first, then the fight's keys on the window. */
function fight(tabRun = true) {
  const screen = document.createElement('div');
  screen.innerHTML = '<canvas></canvas><button id="full">Full screen</button><a href="#x" id="link">Menu</a>';
  document.body.append(screen);
  cleanups.push(installTabWrap(() => screen));
  const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, tabRun });
  cleanups.push(agent.attach(window));
  return { agent, screen };
}

const byId = (id: string): HTMLElement => {
  const node = document.getElementById(id);
  if (node === null) throw new Error(`no #${id}`);
  return node;
};

function send(type: 'keydown' | 'keyup', code: string, target: EventTarget = document.activeElement ?? document.body, init: KeyboardEventInit = {}): void {
  const key = code === 'Space' ? ' ' : code;
  target.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true, ...init }));
}

/** What one press of `code` makes the hero do, with the key let go afterwards. */
function press(agent: KeyboardAgent, code: string): number {
  send('keydown', code);
  const cmd = agent.observe(view);
  send('keyup', code);
  agent.observe(view);
  return cmd;
}

describe('Tab as Run during a fight', () => {
  it('runs without moving focus to a button, so the next attack presses nothing', () => {
    const { agent } = fight();
    send('keydown', 'Tab', document.body);
    expect(document.activeElement).toBe(document.body);
    expect(agent.observe(view) & Cmd.run).toBe(Cmd.run);
  });

  it('Shift+Tab still reaches the controls from the fight', () => {
    fight();
    send('keydown', 'Tab', document.body, { shiftKey: true });
    expect(document.activeElement).toBe(byId('link'));
  });

  it('where Tab is not Run it moves to the first control as before', () => {
    fight(false);
    send('keydown', 'Tab', document.body);
    expect(document.activeElement).toBe(byId('full'));
  });

  it('after the fight detaches, Tab moves focus again', () => {
    const { agent, screen } = fight(false);
    cleanups.pop()?.();
    const running = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, tabRun: true });
    running.attach(window)();
    send('keydown', 'Tab', document.body);
    expect(document.activeElement).toBe(screen.querySelector('#full'));
    expect(agent.observe(view) & Cmd.run).toBe(0);
  });
});

describe('Space and Enter with a control focused', () => {
  it('press the control and do not also make the hero act', () => {
    const { agent } = fight();
    byId('full').focus();
    expect(press(agent, 'Space')).toBe(0);
    expect(press(agent, 'Enter')).toBe(0);
    expect(press(agent, 'NumpadEnter')).toBe(0);
  });

  it('the other fight keys still work from a focused control', () => {
    const { agent } = fight();
    byId('full').focus();
    expect(press(agent, 'KeyA')).not.toBe(0);
    expect(press(agent, 'Digit1')).not.toBe(0);
  });

  it('a focused link is pressed by both, so neither attacks', () => {
    const { agent } = fight();
    byId('link').focus();
    expect(press(agent, 'Enter')).toBe(0);
    expect(press(agent, 'Space')).toBe(0);
  });

  it('a button left focused inside a closed panel does not swallow the attack keys', () => {
    const { agent, screen } = fight();
    byId('full').focus();
    screen.hidden = true;
    expect(press(agent, 'Space')).not.toBe(0);
  });

  it('a key held before focus reached a control is still let go', () => {
    const { agent } = fight();
    send('keydown', 'Space', document.body);
    byId('full').focus();
    send('keyup', 'Space');
    agent.observe(view);
    expect(agent.observe(view)).toBe(0);
  });
});

describe('Resume in a fight', () => {
  it('gives the keys back to the fight, not to the button that had them (Pause, Full screen)', () => {
    const { agent } = fight();
    const dialog = createPauseDialog({ onResume: vi.fn(), onPause: () => undefined });
    cleanups.push(() => { dialog.destroy(); });
    for (const from of [byId('full'), byId('pauseButton')]) {
      from.focus();
      dialog.open();
      dialog.close();
      expect(document.activeElement, from.id).toBe(document.body);
      expect(press(agent, 'Space'), from.id).not.toBe(0);
    }
  });

  it('Restart or Give up from the dialog does not hand focus to a control either', () => {
    fight();
    const dialog = createPauseDialog({ onResume: vi.fn(), onPause: () => undefined });
    byId('full').focus();
    dialog.open();
    dialog.destroy();
    expect(document.activeElement).toBe(document.body);
  });
});

describe('the Online match menu', () => {
  it('closing it with its own button hands the keys back to the fight', () => {
    const noop = (): void => undefined;
    const v = createQuickView({ find: noop, cancel: noop, ready: noop, retry: noop, reload: noop, again: noop, leave: noop, report: noop });
    document.body.append(v.root);
    v.show('playing');
    const menu = byId('quickMenu');
    menu.focus();
    menu.click(); // what Space or Enter does on the focused icon: opens, and stays there
    expect(document.activeElement).toBe(menu);
    menu.click(); // closes
    expect(v.root.classList.contains('panelOpen')).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });
});
