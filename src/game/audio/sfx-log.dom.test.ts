// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { playSfx } from './sfx';

// Moved from tests/e2e/sfx-wiring.spec.ts: the test hook's sfxLog records every playSfx request as `kind:element`, which is how the
// e2e saw wiring without an audio device. Who asks for which cue is pinned in ui-sfx.dom.test.ts (menu click and confirm cues),
// fx/event-fx.test.ts (a hit asks for `hit:<attacker element>`, `hit:void` without one) and scenes/arena-feeds.test.ts (cast, cleanse).
afterEach(() => { delete window.__TTE__; });

describe('playSfx test log', () => {
  it('appends kind:element to window.__TTE__.sfxLog for each request, in order', () => {
    const log: string[] = [];
    (window as unknown as { __TTE__: { sfxLog: string[] } }).__TTE__ = { sfxLog: log };
    playSfx('click', 'water');
    playSfx('hit', 'fire');
    playSfx('cast', 'void');
    expect(log).toEqual(['click:water', 'hit:fire', 'cast:void']);
  });

  it('does nothing without the hook (no throw)', () => {
    expect(() => { playSfx('confirm', 'air'); }).not.toThrow();
  });
});
