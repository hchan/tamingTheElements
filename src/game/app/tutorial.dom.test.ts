import { afterEach, describe, expect, it } from 'vitest';
import { mountTutorial, slotIndex, unmountTutorial } from './tutorial';

describe('tutorial mount', () => {
  afterEach(() => { unmountTutorial(); });

  it('adds a #battle node on mount (no WebGL in happy-dom shows the error) and removes it on unmount', () => {
    const container = document.createElement('div');
    document.body.append(container);
    mountTutorial(container);
    expect(container.querySelector('#battle')).not.toBeNull();
    unmountTutorial();
    expect(container.querySelector('#battle')).toBeNull();
    container.remove();
  });

  it('remount replaces the previous battle node', () => {
    const container = document.createElement('div');
    mountTutorial(container);
    mountTutorial(container);
    expect(container.querySelectorAll('#battle')).toHaveLength(1);
  });

  it('slotIndex finds a slot by kind', () => {
    expect(slotIndex([{ kind: 'attack', cmd: 0 }, { kind: 'guard', cmd: 1 }] as never, { kind: 'guard' } as never)).toBe(1);
  });
});
