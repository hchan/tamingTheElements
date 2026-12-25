import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/ui/styles/training-layout.css', 'utf8');

// The training arena is scaled down, so the 44 px fullscreen button at its top right covered the foe's portrait (1280x720, 1366x768).
describe('fullscreen button on the training page', () => {
  it('sits at the foot of the arena, on the empty end of the action bar, not on the portraits', () => {
    const rule = /#menu \.trainingPage > \.trainingArena #fullscreenToggle \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/top:\s*auto;/);
    expect(rule).toMatch(/bottom:\s*4px;/);
  });
});
