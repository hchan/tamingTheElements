import { afterEach, describe, expect, it, vi } from 'vitest';
import { KO_FALLBACK_HEROES } from './ko-fallback';
import { KO_STILL_HEROES, RESULT_STILL_SIZE, koStillFor, koStillUrl, showKoStill } from './ko-still';

vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: true }) }));

describe('ko still', () => {
  it('covers the 16 approved heroes (files pinned in tests/repo/ko-frames), and none of them keeps the fallback', () => {
    expect([...KO_STILL_HEROES].sort()).toEqual(['abyssor', 'brazgor', 'curomo', 'durrok', 'glimmaw', 'hyalia', 'kindrel', 'nykra', 'ouroth', 'pax', 'quarrak', 'sindarosa', 'treenoc', 'umbrel', 'vortigal', 'zephra']);
    for (const h of KO_STILL_HEROES) {
      expect(KO_FALLBACK_HEROES.has(h), h).toBe(false);
    }
  });

  it('needs a loss and an eligible hero; released heroes need no flag', () => {
    expect(koStillFor('umbrel', true, '', false, '/')).toBe('/assets/img/ko/umbrel_ko.png');
    expect(koStillFor('nykra', true, '?ff=roster24', true, '/x')).toBe('/x/assets/img/ko/nykra_ko.png');
    expect(koStillFor('abyssor', true, '?ff=roster24', true, '/x')).toBe('/x/assets/img/ko/abyssor_ko.png');
    expect(koStillFor('nykra', false, '', false, '/')).toBeNull();
    expect(koStillFor('fiara', true, '', false, '/')).toBeNull();
    expect(koStillUrl('/g/', 'nykra')).toBe('/g/assets/img/ko/nykra_ko.png');
  });

  it('sizes result stills by height as well as width (aspect kept, not cropped) so the buttons stay above a 720p fold', () => {
    expect(RESULT_STILL_SIZE).toMatch(/max-width:min\(300px,60vw\)/);
    expect(RESULT_STILL_SIZE).toMatch(/max-height:min\(\d+px,\d+vh\)/);
    expect(RESULT_STILL_SIZE).toContain('object-fit:contain');
    expect(RESULT_STILL_SIZE).not.toMatch(/(^|;)height:\d/);
  });
});

describe('showKoStill', () => {
  class FakeImage {
    static made: FakeImage[] = [];
    onload: (() => void) | null = null;
    src = '';
    className = '';
    alt = '';
    dataset: Record<string, string> = {};
    style = { cssText: '' };
    attrs: Record<string, string> = {};
    constructor() { FakeImage.made.push(this); }
    setAttribute(k: string, v: string): void { this.attrs[k] = v; }
  }
  const setup = () => {
    FakeImage.made = [];
    vi.stubGlobal('Image', FakeImage);
    const face = { isConnected: true, replaceWith: vi.fn() };
    const selectors: string[] = [];
    const root = { querySelector: (q: string) => { selectors.push(q); return face; } } as unknown as HTMLElement;
    return { face, root, selectors };
  };
  afterEach(() => { vi.unstubAllGlobals(); });

  it('fetches the still and swaps the loser face once it loads', () => {
    const { face, root, selectors } = setup();
    showKoStill(root, 'umbrel', 'main', true, '', false, '/');
    expect(FakeImage.made).toHaveLength(1);
    const img = FakeImage.made[0] as FakeImage;
    expect(img.src).toBe('/assets/img/ko/umbrel_ko.png');
    expect(face.replaceWith).not.toHaveBeenCalled();
    img.onload?.();
    expect(selectors).toEqual(['.matchEndMain .matchEndFace']);
    expect(face.replaceWith).toHaveBeenCalledWith(img);
    expect(img.dataset['hero']).toBe('umbrel');
    expect(img.className).toBe('matchEndKoStill');
  });

  it('is a no-op when the hero did not lose or has no still', () => {
    const { face, root } = setup();
    showKoStill(root, 'umbrel', 'main', false, '', false, '/');
    showKoStill(root, 'fiara', 'side', true, '', false, '/');
    expect(FakeImage.made).toHaveLength(0);
    expect(face.replaceWith).not.toHaveBeenCalled();
  });

  it('keeps the face when it is no longer connected', () => {
    const { face, root } = setup();
    face.isConnected = false;
    showKoStill(root, 'umbrel', 'side', true, '', false, '/');
    FakeImage.made[0]?.onload?.();
    expect(face.replaceWith).not.toHaveBeenCalled();
  });
});
