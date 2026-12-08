import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import type { FrameResolver, ResolvedFrame } from '../assets/sheet-frames';
import { SheetBook } from './pose-sheets';
import { scanFrameOpaque } from './opaque-scan';

vi.mock('../fx/hero-grade', () => ({ gradedHeroTexture: (_s: unknown, key: string): string => `${key}~grim` }));
vi.mock('./opaque-scan', () => ({ scanFrameOpaque: vi.fn() }));

interface FakeFrame { width: number; height: number; customData: Record<string, unknown> }

function fakeScene(preloaded = false) {
  const textures = new Set<string>(preloaded ? ['sheet:a'] : []);
  const added: string[] = [];
  const frame: FakeFrame = { width: 8, height: 8, customData: {} };
  const once = new Map<string, () => void>();
  const loadImage = vi.fn();
  const start = vi.fn();
  const scene = {
    textures: {
      exists: (k: string) => textures.has(k),
      get: () => ({ has: (n: string) => added.includes(n), add: (n: string) => { added.push(n); }, get: () => frame }),
    },
    load: { once: (ev: string, cb: () => void) => { once.set(ev, cb); }, image: loadImage, start },
  };
  return { scene: scene as unknown as Phaser.Scene, added, frame, once, loadImage, start, textures };
}

const rect = { x: 0, y: 0, w: 8, h: 8 };
function resolver(opts: { url?: string; box?: typeof rect; resolved?: ResolvedFrame } = {}): FrameResolver {
  return {
    resolveFrame: () => opts.resolved ?? ({ source: 'own', texture: 'sheet:a', frame: 'idle/0#0', rect, box: rect, flipX: false } as unknown as ResolvedFrame),
    hasSheet: () => opts.url !== undefined,
    sheetUrl: () => opts.url,
    frames: () => [{ name: 'idle/0#0', rect, box: opts.box ?? rect }],
  };
}

beforeEach(() => { vi.mocked(scanFrameOpaque).mockClear(); });

describe('SheetBook', () => {
  it('requests nothing for a sprite without an atlas', () => {
    const s = fakeScene();
    const b = new SheetBook(s.scene, resolver(), '/');
    b.want('a');
    expect(s.loadImage).not.toHaveBeenCalled();
    expect(b.has('a')).toBe(false);
    expect(b.loaded).toEqual([]);
  });

  it('loads an atlas once from <base>assets/<url> and registers frames on completion', () => {
    const s = fakeScene();
    const b = new SheetBook(s.scene, resolver({ url: 'a.png' }), '/g/');
    b.want('a');
    b.want('a');
    expect(s.loadImage).toHaveBeenCalledTimes(1);
    expect(s.loadImage).toHaveBeenCalledWith('sheet:a', '/g/assets/a.png');
    expect(s.start).toHaveBeenCalledTimes(1);
    expect(b.has('a')).toBe(false);
    s.textures.add('sheet:a');
    s.once.get('filecomplete-image-sheet:a')?.();
    expect(b.has('a')).toBe(true);
    expect(s.added).toEqual(['idle/0#0']);
  });

  it('registers immediately when the texture already exists, without loading', () => {
    const s = fakeScene(true);
    const b = new SheetBook(s.scene, resolver({ url: 'a.png' }), '/');
    b.want('a');
    expect(s.loadImage).not.toHaveBeenCalled();
    expect(b.loaded).toEqual(['a']);
  });

  it('draws plain frames from the graded copy and never scans', () => {
    const s = fakeScene(true);
    const b = new SheetBook(s.scene, resolver({ url: 'a.png' }), '/');
    b.want('a');
    expect(b.texture('a', 'sheet:a')).toBe('sheet:a~grim');
    expect(scanFrameOpaque).not.toHaveBeenCalled();
  });

  it('keeps boxed portrait frames ungraded, records the box and scans opacity', () => {
    const s = fakeScene(true);
    const box = { x: 1, y: 2, w: 20, h: 30 };
    const b = new SheetBook(s.scene, resolver({ url: 'a.png', box }), '/');
    b.want('a');
    expect(b.texture('a', 'sheet:a')).toBe('sheet:a');
    expect(s.frame.customData['tteBox']).toEqual(box);
    expect(scanFrameOpaque).toHaveBeenCalledTimes(1);
  });

  it('texture falls back to the plain key for an unloaded sprite', () => {
    const b = new SheetBook(fakeScene().scene, resolver(), '/');
    expect(b.texture('zz', 'plain')).toBe('plain');
  });

  it('frame is undefined until loaded, and for legacy rows', () => {
    const legacy = { source: 'legacy', legacy: {} } as unknown as ResolvedFrame;
    const b = new SheetBook(fakeScene(true).scene, resolver({ url: 'a.png', resolved: legacy }), '/');
    expect(b.frame('a', 'idle', 0, 0)).toBeUndefined();
    b.want('a');
    expect(b.frame('a', 'idle', 0, 0)).toBeUndefined();
    const own = new SheetBook(fakeScene(true).scene, resolver({ url: 'a.png' }), '/');
    expect(own.frame('a', 'idle', 0, 0)).toBeUndefined();
    own.want('a');
    expect(own.frame('a', 'idle', 0, 0)?.source).toBe('own');
  });

  it('loaded lists ready sprites sorted', () => {
    const s = fakeScene(true);
    s.textures.add('sheet:b');
    const b = new SheetBook(s.scene, resolver({ url: 'x.png' }), '/');
    b.want('b');
    b.want('a');
    expect(b.loaded).toEqual(['a', 'b']);
  });
});
