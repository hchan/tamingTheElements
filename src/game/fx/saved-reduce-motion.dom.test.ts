// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setSavedPrefs } from '../platform/a11y/prefs';
import { showKoCollapse } from './ko-collapse';
import { applyKoStill } from './ko-still';
import { KO_FALLBACK_HEROES, showKoFallback } from './ko-fallback';
import { FLASH_HEROES, showVictoryStill } from './victory-still';

/** An Image whose load fires as soon as `src` is set, so the onload path runs synchronously. */
function stubInstantImage(): void {
  vi.stubGlobal('Image', function FakeImage() {
    const img = document.createElement('img');
    Object.defineProperty(img, 'src', { set: () => { img.onload?.(new Event('load')); }, get: () => '' });
    return img;
  });
}

function resultRoot(): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = '<div class="matchEndMain"><div class="matchEndFace"></div><div class="matchEndName"></div></div>';
  document.body.append(root);
  return root;
}

afterEach(() => {
  vi.unstubAllGlobals();
  setSavedPrefs({});
  document.body.replaceChildren();
});

describe('KO result animations honour the saved Reduce motion setting (OS query off)', () => {
  it('ko-collapse: saved reduce motion jumps to the end state with no particles', () => {
    stubInstantImage();
    const durations: number[] = [];
    HTMLElement.prototype.animate = ((_k: Keyframe[], o: KeyframeAnimationOptions) => { durations.push(Number(o.duration)); return {}; }) as unknown as HTMLElement['animate'];
    setSavedPrefs({ reduceMotion: true });
    const root = resultRoot();
    showKoCollapse(root, 'lavax', 'main', true, '', false, '/');
    expect(root.querySelector('.matchEndKoCollapse')).not.toBeNull();
    expect(durations).toEqual([1]);
  });

  it('ko-still: saved reduce motion skips the fade-in', () => {
    stubInstantImage();
    let calls = 0;
    HTMLElement.prototype.animate = (() => { calls++; return {}; }) as unknown as HTMLElement['animate'];
    setSavedPrefs({ reduceMotion: true });
    const root = resultRoot();
    applyKoStill(root, 'umbrel', 'main', '/x.png');
    expect(root.querySelector('.matchEndKoStill')).not.toBeNull();
    expect(calls).toBe(0);
    setSavedPrefs({ reduceMotion: false });
    applyKoStill(resultRoot(), 'umbrel', 'main', '/x.png');
    expect(calls).toBe(1);
  });

  it('ko-fallback: saved reduce motion plays the colour-only keyframes', () => {
    (KO_FALLBACK_HEROES as Set<string>).add('zz');
    const frames: Keyframe[][] = [];
    HTMLElement.prototype.animate = ((k: Keyframe[]) => { frames.push(k); return {}; }) as unknown as HTMLElement['animate'];
    try {
      setSavedPrefs({ reduceMotion: true });
      showKoFallback(resultRoot(), 'zz', 'main', true, '?ff=roster24', true);
      setSavedPrefs({ reduceMotion: false });
      showKoFallback(resultRoot(), 'zz', 'main', true, '?ff=roster24', true);
    } finally { (KO_FALLBACK_HEROES as Set<string>).delete('zz'); }
    expect(frames.map((f) => f.length)).toEqual([2, 3]);
  });

  it('victory flash: saved reduce motion skips the flash', () => {
    (FLASH_HEROES as Set<string>).add('zz');
    let calls = 0;
    HTMLElement.prototype.animate = (() => { calls++; return {}; }) as unknown as HTMLElement['animate'];
    try {
      setSavedPrefs({ reduceMotion: true });
      showVictoryStill(resultRoot(), 'zz', true, '?ff=roster24', true, '/');
      expect(calls).toBe(0);
      setSavedPrefs({ reduceMotion: false });
      showVictoryStill(resultRoot(), 'zz', true, '?ff=roster24', true, '/');
      expect(calls).toBe(1);
    } finally { (FLASH_HEROES as Set<string>).delete('zz'); }
  });
});
