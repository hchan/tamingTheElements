// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { focusHeading } from '../../ui/keyboard';
import { destroyGame } from './game-handle';

/** Leaving the story (B, then Help): the old screen stays in the page until Phaser has destroyed, a frame later. */
describe('a screen waiting for its game to be destroyed', () => {
  it('does not take the focus meant for the new page heading', () => {
    const container = document.createElement('div');
    container.innerHTML = '<div id="doomed"><h1>Story</h1></div>';
    document.body.append(container);
    const doomed = container.querySelector<HTMLElement>('#doomed') ?? undefined;
    let destroyed = (): void => undefined;
    destroyGame({ destroy: () => undefined, events: { once: (_e, fn) => { destroyed = fn; } } }, doomed);
    const next = document.createElement('h1');
    next.textContent = 'Help';
    container.append(next);
    focusHeading(container);
    destroyed();
    expect(document.activeElement).toBe(next);
    container.remove();
  });
});
