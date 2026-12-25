// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mountContextLossNotice } from './context-loss-notice';

const notices = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('#graphicsLost')];

describe('mountContextLossNotice', () => {
  it('says what happened while the graphics context is lost, and clears when it returns', () => {
    const canvas = document.createElement('canvas');
    const off = mountContextLossNotice(canvas);
    expect(notices()).toHaveLength(0);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(notices()).toHaveLength(1);
    const n = notices()[0];
    expect(n?.getAttribute('role')).toBe('alert');
    expect(n?.textContent).toContain('reload the page');
    expect(n?.style.pointerEvents).toBe('none');
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(notices()).toHaveLength(0);
    off();
  });

  it('takes the message with it when the game is destroyed', () => {
    const canvas = document.createElement('canvas');
    const off = mountContextLossNotice(canvas);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    off();
    expect(notices()).toHaveLength(0);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(notices()).toHaveLength(0);
  });
});
