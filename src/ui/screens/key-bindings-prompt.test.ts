import { describe, expect, it } from 'vitest';
import { ACTION_LABELS, GAME_ACTIONS } from '../../game/platform/input/bindings';
import { capturePrompt } from './key-bindings';

describe('capturePrompt', () => {
  it.each([...GAME_ACTIONS])('names the label and the cancel key for %s', (action) => {
    const text = capturePrompt(action);
    expect(text).toContain(ACTION_LABELS[action]);
    expect(text.endsWith('Escape cancels.')).toBe(true);
  });
});
