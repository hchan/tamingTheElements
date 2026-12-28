// @vitest-environment happy-dom
import { Cmd, type ObservationView } from '@core/index';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keyInput as key } from './key-input-testkit';
import { KeyboardAgent } from './keyboard-agent';

const view = { arcade: undefined } as unknown as ObservationView;
let off: (() => void) | undefined;

afterEach(() => {
  off?.();
  off = undefined;
  document.body.replaceChildren();
});

function agent(onEffect = vi.fn()) {
  return new KeyboardAgent({ capturable: () => false, onEffect, cheatsEnabled: false });
}

/** A keydown on `target` of a page whose fight is listening; returns whether the page was kept from acting on it. */
function kept(code: string, init: KeyboardEventInit = {}, target: Element = document.body): boolean {
  const e = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e.defaultPrevented;
}

describe('a browser or system shortcut is not a game press', () => {
  it('a key pressed with Alt or Command does not move the hero', () => {
    for (const mod of [{ altKey: true }, { metaKey: true }]) {
      const a = agent();
      a.handle(key('down', 'KeyD', mod));
      expect(a.observe(view)).toBe(0);
    }
  });

  it('Ctrl or Command with Shift+P does not pause, and AltGr+M does not mute', () => {
    const onEffect = vi.fn();
    const a = agent(onEffect);
    a.handle(key('down', 'KeyP', { shiftKey: true, metaKey: true }));
    a.handle(key('down', 'KeyP', { shiftKey: true, ctrlKey: true }));
    a.handle(key('down', 'KeyM', { ctrlKey: true, altKey: true }));
    expect(onEffect).not.toHaveBeenCalled();
    a.handle(key('down', 'KeyP', { shiftKey: true }));
    a.handle(key('down', 'KeyM', { ctrlKey: true }));
    expect(onEffect.mock.calls).toEqual([['pause'], ['mute']]);
  });

  it('a Command key-up the page never got does not leave the keys dead or a direction stuck', () => {
    const a = agent();
    a.handle(key('down', 'KeyD'));
    a.handle(key('down', 'MetaLeft', { metaKey: true }));
    a.observe(view);
    // The screenshot tool took both key-ups; the next press says Command is no longer down.
    a.handle(key('down', 'KeyA', { metaKey: false }));
    expect(a.observe(view)).toBe(Cmd.left);
  });
});

describe('the page does not scroll under a fight', () => {
  it.each(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])('%s on the page or the canvas is kept from scrolling', (code) => {
    off = agent().attach(window);
    const canvas = document.body.appendChild(document.createElement('canvas'));
    expect(kept(code)).toBe(true);
    expect(kept(code, { repeat: true })).toBe(true);
    expect(kept(code, {}, canvas)).toBe(true);
  });

  it('a control, a dialog and a browser shortcut keep the key', () => {
    off = agent().attach(window);
    const slider = document.body.appendChild(document.createElement('input'));
    slider.type = 'range';
    const panel = document.body.appendChild(document.createElement('div'));
    panel.tabIndex = -1;
    expect(kept('ArrowDown', {}, slider)).toBe(false);
    expect(kept('ArrowDown', {}, panel)).toBe(false);
    for (const mod of [{ altKey: true }, { metaKey: true }, { ctrlKey: true }]) expect(kept('ArrowLeft', mod)).toBe(false);
    expect(kept('PageDown')).toBe(false); // not a key this player has bound
  });
});
