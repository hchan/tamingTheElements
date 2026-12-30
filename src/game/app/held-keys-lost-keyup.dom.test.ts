// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { KeyboardAgent } from '../input/keyboard-agent';
import { getBindings } from '../platform/input/bindings';
import { touchButton } from './touch-controls';
import { mountTraining, unmountTraining } from './training';

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const off of cleanups.splice(0).reverse()) off();
  document.body.replaceChildren();
});

const send = (type: 'keydown' | 'keyup', code: string, key: string, target: EventTarget = document.body): void => {
  target.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true }));
};

describe('a key held in the fight and let go over an action bar button', () => {
  it.each([['Space', ' '], ['Enter', 'Enter']])('%s is let go', (code, key) => {
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false });
    cleanups.push(agent.attach(window));
    const button = touchButton('Dash');
    document.body.append(button);
    send('keydown', code, key);
    expect(agent.holdsKey()).toBe(true);
    button.focus();
    send('keyup', code, key, button);
    expect(agent.holdsKey()).toBe(false);
  });
});

describe('an action bar button after the page lost a key-up', () => {
  it.each(['contextmenu', 'visibilitychange'])('lets its action go after %s took the same key', (lost) => {
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false });
    cleanups.push(agent.attach(window));
    const button = touchButton('Dash');
    button.setPointerCapture = () => undefined;
    document.body.append(button);
    send('keydown', getBindings().dash[0] ?? '', '');
    // The key is let go while the menu is up or the tab hidden: no key-up reaches the page.
    document.body.dispatchEvent(new Event(lost, { bubbles: true, cancelable: true }));
    expect(agent.holdsKey()).toBe(false);
    for (const type of ['pointerdown', 'pointerup']) {
      button.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, button: 0 }));
    }
    expect(agent.holdsKey()).toBe(false);
  });
});

describe('Training "Keys held" and a browser menu', () => {
  const empty = (): string | undefined => document.getElementById('trainingInputKeys')?.dataset['empty'];
  const start = (): void => {
    const host = document.createElement('div');
    document.body.append(host);
    mountTraining(host);
    cleanups.push(unmountTraining);
    send('keydown', 'KeyD', 'd');
    expect(empty()).toBe('false');
  };
  const menu = (cancelled: boolean): void => {
    const e = new Event('contextmenu', { bubbles: true, cancelable: true });
    if (cancelled) e.preventDefault();
    document.body.dispatchEvent(e);
  };

  it('empties when a menu opens, which takes the key-up', () => {
    start();
    menu(false);
    expect(empty()).toBe('true');
  });

  it('keeps the key when the menu is cancelled, as on the arena', () => {
    start();
    menu(true);
    expect(empty()).toBe('false');
  });
});
