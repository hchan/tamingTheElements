// @vitest-environment happy-dom
// Two players on one keyboard: the hero panel names the keys Player 1 really has, never one that drives Player 2.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountArcade, unmountArcade } from './arcade-versus';
import { deps, installArcadeHooks } from './arcade-versus-test-helpers';
import { DEFAULT_BINDINGS, SF_PRESET_BINDINGS, setBindings } from '../platform/input/bindings';
import { change, sel } from '@ui/screens/arcade-versus-kit';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

installArcadeHooks();
afterEach(() => {
  unmountArcade();
  setBindings(DEFAULT_BINDINGS);
  document.body.replaceChildren();
});

/** The keys in the lesson's "name (key / button)" lines. */
const lessonKeys = (): (string | undefined)[] => [...document.querySelectorAll('.heroPanel .heroLessonName')].map((n) => /\((.*) \/ /.exec(n.textContent)?.[1]);

describe('hero panel keys with two players', () => {
  it('under the fighting-game layout, the lesson does not name J or K (Player 2 moves with them)', () => {
    setBindings(SF_PRESET_BINDINGS);
    mountArcade(document.body, deps());
    expect(lessonKeys()).toEqual(['J', 'K']);
    change(sel('arcadeMode'), 'local');
    expect(lessonKeys()).toEqual(['Space', 'Enter']);
    change(sel('arcadeMode'), 'ai');
    expect(lessonKeys()).toEqual(['J', 'K']);
  });
});
