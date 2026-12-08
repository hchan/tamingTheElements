import { describe, expect, it } from 'vitest';
import { aiIconKey, aiIconKeyOfSprite, wearAiIcon } from './ability-icon-art';

type IconArg = Parameters<typeof wearAiIcon>[0];
type TexArg = Parameters<typeof wearAiIcon>[2];

function fakeIcon(key = 'other') {
  const log = { textures: [] as string[], visible: undefined as boolean | undefined, pos: undefined as [number, number] | undefined, size: undefined as [number, number] | undefined };
  const icon = {
    texture: { key },
    setTexture(k: string) { icon.texture.key = k; log.textures.push(k); return icon; },
    setVisible(v: boolean) { log.visible = v; return icon; },
    setPosition(x: number, y: number) { log.pos = [x, y]; return icon; },
    setDisplaySize(w: number, h: number) { log.size = [w, h]; return icon; },
  };
  return { icon: icon as unknown as IconArg, log };
}
const loaded = (...keys: string[]) => ({ exists: (k: string) => keys.includes(k) }) as unknown as TexArg;
const slot = { x: 10, y: 20, size: 42 };
const id = (n: number): number => n;

describe('aiIconKey', () => {
  it('prefixes the slot name', () => {
    expect(aiIconKey('gust')).toBe('hud:ability:gust');
  });
});

describe('aiIconKeyOfSprite', () => {
  it('maps bar sprite keys to their icon texture keys', () => {
    expect(aiIconKeyOfSprite('emberBite')).toBe(aiIconKey('ember_bite'));
    expect(aiIconKeyOfSprite('talonRake')).toBe(aiIconKey('talon_rake'));
  });
  it('is undefined for an unknown sprite', () => {
    expect(aiIconKeyOfSprite('noSuchSprite')).toBeUndefined();
  });
  // Known gap: BY_SPRITE is a plain object, so an inherited name returns Object.prototype.toString and a bogus key. Source not fixed here.
  it.fails('is undefined for an inherited Object.prototype name', () => {
    expect(aiIconKeyOfSprite('toString')).toBeUndefined();
  });
});

describe('wearAiIcon', () => {
  it('returns false and leaves the icon alone for a sprite with no icon', () => {
    const { icon, log } = fakeIcon();
    expect(wearAiIcon(icon, 'noSuchSprite', loaded('hud:ability:ember_bite'), undefined, slot, 1, id, id)).toBe(false);
    expect(log.visible).toBeUndefined();
  });

  it('returns false when the texture is not loaded', () => {
    const { icon, log } = fakeIcon();
    expect(wearAiIcon(icon, 'emberBite', loaded(), undefined, slot, 1, id, id)).toBe(false);
    expect(log.textures).toEqual([]);
  });

  it('fills the slot one pixel in, scaled and mapped through wx/wy', () => {
    const { icon, log } = fakeIcon();
    expect(wearAiIcon(icon, 'emberBite', loaded('hud:ability:ember_bite'), undefined, slot, 2, (x) => x + 100, (y) => y + 200)).toBe(true);
    expect(log.textures).toEqual(['hud:ability:ember_bite']);
    expect(log.visible).toBe(true);
    expect(log.pos).toEqual([111, 221]);
    expect(log.size).toEqual([80, 80]);
  });

  it('centres a square icon in the dressed-bar parts box', () => {
    const { icon, log } = fakeIcon();
    wearAiIcon(icon, 'skitter', loaded('hud:ability:skitter'), { x: 0, y: 5, w: 30, h: 20 }, slot, 1, id, id);
    expect(log.pos).toEqual([5, 5]);
    expect(log.size).toEqual([20, 20]);
  });

  it('does not reset a texture that is already worn', () => {
    const { icon, log } = fakeIcon('hud:ability:stoop');
    wearAiIcon(icon, 'stoop', loaded('hud:ability:stoop'), undefined, slot, 1, id, id);
    expect(log.textures).toEqual([]);
  });
});
