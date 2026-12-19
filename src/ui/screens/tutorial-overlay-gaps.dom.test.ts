// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { leaveOnEscape, ringBox, tutorialOverlay, TUTORIAL_CARD_ID } from './tutorial-overlay';

afterEach(() => {
  document.body.replaceChildren();
});

const q = (root: HTMLElement, sel: string): HTMLElement => root.querySelector<HTMLElement>(sel) as HTMLElement;

describe('tutorialOverlay card and ring', () => {
  it('writes "N of M" with a one-based step, the title and the prompt', () => {
    const o = tutorialOverlay({ onSkip: () => undefined, reducedMotion: true });
    o.setLesson({ title: 'Dash', prompt: 'Tap dash.' }, 1, 4);
    expect(q(o.root, '#tutorialStep').textContent).toBe('2 of 4');
    expect(q(o.root, '#tutorialTitle').textContent).toBe('Dash');
    expect(q(o.root, '#tutorialPrompt').textContent).toBe('Tap dash.');
    expect(q(o.root, `#${TUTORIAL_CARD_ID}`).hidden).toBe(false);
  });

  it('hides the card for a null lesson and leaves the old text untouched', () => {
    const o = tutorialOverlay({ onSkip: () => undefined, reducedMotion: true });
    o.setLesson({ title: 'Dash', prompt: 'Tap dash.' }, 0, 2);
    o.setLesson(null, 0, 2);
    expect(q(o.root, `#${TUTORIAL_CARD_ID}`).hidden).toBe(true);
    o.setLesson({ title: 'Jump', prompt: 'Tap jump.' }, 1, 2);
    expect(q(o.root, `#${TUTORIAL_CARD_ID}`).hidden).toBe(false);
    expect(q(o.root, '#tutorialStep').textContent).toBe('2 of 2');
  });

  it('places the ring in rounded px and hides it again on null', () => {
    const o = tutorialOverlay({ onSkip: () => undefined, reducedMotion: true });
    const ring = q(o.root, '#tutorialRing');
    expect(ring.style.display).toBe('none');
    o.setRing({ left: 1.234, top: 2.25, width: 30.06, height: 40 });
    expect(ring.style.display).toBe('block');
    expect([ring.style.left, ring.style.top, ring.style.width, ring.style.height]).toEqual(['1.2px', '2.3px', '30.1px', '40px']);
    o.setRing(null);
    expect(ring.style.display).toBe('none');
  });

  it('showDone shows the closing card, hides the ring and accepts a custom back label', () => {
    const o = tutorialOverlay({ onSkip: () => undefined, reducedMotion: true });
    document.body.append(o.root);
    o.setLesson(null, 0, 1);
    o.setRing({ left: 0, top: 0, width: 10, height: 10 });
    o.showDone('All done.', 'Back to Versus');
    expect(q(o.root, `#${TUTORIAL_CARD_ID}`).hidden).toBe(false);
    expect(q(o.root, '#tutorialStep').textContent).toBe('Done');
    expect(q(o.root, '#tutorialTitle').textContent).toBe('Practice complete');
    expect(q(o.root, '#tutorialPrompt').textContent).toBe('All done.');
    expect(q(o.root, '#tutorialSkip').textContent).toBe('Back to Versus');
    expect(q(o.root, '#tutorialRing').style.display).toBe('none');
  });

  it('keeps the pulse animation on the ring only when motion is allowed', () => {
    const moving = tutorialOverlay({ onSkip: () => undefined, reducedMotion: false });
    expect(q(moving.root, 'style').textContent).toContain('tutorialPulse');
    expect(q(moving.root, '#tutorialRing').getAttribute('style')).toContain('animation');
  });

  it('labels the card region for assistive tech', () => {
    const o = tutorialOverlay({ onSkip: () => undefined, reducedMotion: true });
    const card = q(o.root, `#${TUTORIAL_CARD_ID}`);
    expect(card.getAttribute('role')).toBe('region');
    expect(card.getAttribute('aria-label')).toBe('How to play');
    expect(q(o.root, '#tutorialRing').getAttribute('aria-hidden')).toBe('true');
  });
});

describe('ringBox letterboxing', () => {
  it('scales by the smaller axis and centres the 16:9 box in a tall canvas', () => {
    // 640x720 canvas: k = min(0.5, 1) = 0.5; box is 640x360 at the bottom.
    const b = ringBox({ x: 0, y: 0, size: 100 }, { left: 0, top: 0, width: 640, height: 720 }, { left: 0, top: 0 });
    expect(b.top).toBe(720 - 360 - 4);
    expect(b.left).toBe(-4);
    expect(b.width).toBe(58);
  });
});

describe('leaveOnEscape guards', () => {
  const press = (init: KeyboardEventInit & { prevent?: boolean }): void => {
    const e = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, ...init });
    if (init.prevent) e.preventDefault();
    document.dispatchEvent(e);
  };

  it('ignores a key repeat, a handled event and a blocked state', () => {
    const cb = vi.fn();
    let blocked = true;
    const off = leaveOnEscape(document, cb, () => blocked);
    press({});
    expect(cb).not.toHaveBeenCalled();
    blocked = false;
    press({ repeat: true });
    press({ prevent: true });
    expect(cb).not.toHaveBeenCalled();
    press({});
    expect(cb).toHaveBeenCalledTimes(1);
    off();
  });
});
