// @vitest-environment happy-dom
/** Shift plus the physical KeyP pauses, so the words name what this keyboard prints there; a pad player is told theirs too. */
import { afterEach, describe, expect, it } from 'vitest';
import { KEY_LAYOUT_KEY, watchKeyLayout } from '../platform/input/key-layout';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { MATCH_START, MATCH_START_ONLINE } from './announcer';
import { pauseHint } from './pause-dialog';

afterEach(() => {
  localStorage.clear();
  resetPadUsed();
  setPadOverrides({});
});

describe('the key that pauses is named by the player’s own layout', () => {
  it('reads L on Dvorak, in the pause dialog and at the start of a match', () => {
    // As kept from an earlier visit.
    localStorage.setItem(KEY_LAYOUT_KEY, JSON.stringify({ KeyP: 'L' }));
    watchKeyLayout(window, localStorage);
    expect(pauseHint()).toContain('Press Escape or Shift L to resume.');
    expect(MATCH_START.text).toBe('Match started. Press Shift L to pause.');
    expect(MATCH_START_ONLINE.text).toBe('Match started.');
  });
});

describe('the pause button, for a player on a pad', () => {
  it('is named at the start of a match as well as the keys, as the player bound it', () => {
    expect(MATCH_START.text).not.toContain('gamepad');
    notePadUsed();
    expect(MATCH_START.text).toMatch(/^Match started\. Press Shift . to pause\. On a gamepad, press Start\.$/);
    expect(MATCH_START_ONLINE.text).toBe('Match started.');
    setPadOverrides({ pause: 8 });
    expect(MATCH_START.text).toContain('On a gamepad, press Back.');
  });
});
