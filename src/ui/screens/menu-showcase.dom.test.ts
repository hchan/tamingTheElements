// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "handleDisabledFileLoadingAsSuccess": true } }
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mainMenuScreen } from './main-menu';
import { MENU_SHOWCASE_ID, mountShowcase, slotsFor } from './menu-showcase';

afterEach(() => {
  document.body.replaceChildren();
  document.head.querySelector('#menuShowcaseCss')?.remove();
  vi.unstubAllEnvs();
});

describe('menu showcase', () => {
  it('slot count follows the viewport', () => {
    expect(slotsFor(390, 844)).toEqual(['ground']);
    expect(slotsFor(844, 390)).toEqual(['ground', 'ground']);
    expect(slotsFor(1280, 720)).toEqual(['ground', 'ground']);
    expect(slotsFor(2560, 1440)).toEqual(['ground', 'ground', 'floater']);
  });

  it('a mount that resolves after the environment was torn down is a no-op instead of an unhandled ReferenceError', () => {
    const host = document.createElement('div');
    vi.stubGlobal('document', undefined);
    try {
      const off = mountShowcase(host);
      off();
      expect(host.childNodes.length).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('mounts an aria-hidden, unfocusable, text-free layer and leaves nothing behind', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const before = document.head.children.length;
    const off = mountShowcase(host);
    const layer = host.querySelector(`#${MENU_SHOWCASE_ID}`);
    expect(layer?.getAttribute('aria-hidden')).toBe('true');
    expect(layer?.querySelectorAll('img').length).toBeGreaterThan(0);
    expect(layer?.querySelectorAll('a, button, input, [tabindex]').length).toBe(0);
    expect([...(layer?.querySelectorAll('img') ?? [])].every((i) => i.alt === '')).toBe(true);
    expect(layer?.textContent).toBe('');
    off();
    expect(host.querySelector(`#${MENU_SHOWCASE_ID}`)).toBeNull();
    expect(document.head.children.length).toBe(before);
  });

  it('the main menu keeps its five entries and adds the layer lazily, removing it on unmount', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const s = mainMenuScreen({ load: () => null, navigate: () => undefined })(null);
    s.mount(host);
    expect([...host.querySelectorAll('li button')].map((b) => b.textContent)).toEqual([
      'World Tour',
      'Versus',
      'Online',
      'Settings',
      'Help',
    ]);
    await expect.poll(() => host.querySelector(`#${MENU_SHOWCASE_ID}`) !== null).toBe(true);
    expect(host.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
    s.unmount();
    expect(host.querySelector(`#${MENU_SHOWCASE_ID}`)).toBeNull();
    expect(host.children.length).toBe(0);
  });
});

describe('menu showcase flank fit (idea-b65)', () => {
  it('caps flank height so the figure fits between the viewport edge and the menu column', async () => {
    // Dom tests run under Node; the specifier is a variable so the browser tsconfig never needs @types/node.
    const fsSpecifier = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as {
      readFileSync: (path: string, encoding: 'utf8') => string;
    };
    const css = readFileSync('public/assets/css/menu-showcase.css', 'utf8');
    expect(css).toMatch(/--sc-room:\s*calc\(\(50vw - 13em\)/);
    expect(css).toMatch(/\.scSlot-left,\s*\.scSlot-right\s*\{[^}]*--sc-h:\s*min\(/);
  });
});

describe('menu showcase SD art srcset fallback', () => {
  async function firstImage(sdArt: '0' | '1'): Promise<HTMLImageElement> {
    vi.stubEnv('VITE_SD_ART', sdArt);
    vi.resetModules();
    const mod = await import('./menu-showcase');
    const host = document.createElement('div');
    document.body.append(host);
    mod.mountShowcase(host);
    const img = host.querySelector('img');
    if (!img) throw new Error('no showcase image');
    return img;
  }

  it('with SD art on, a failed webp falls back to the original png exactly once', async () => {
    const img = await firstImage('1');
    expect(img.getAttribute('srcset')).toContain('-512.webp');
    img.dispatchEvent(new Event('error'));
    expect(img.hasAttribute('srcset')).toBe(false);
    expect(img.getAttribute('src')).toMatch(/Large\.png$/);
    const fallback = img.getAttribute('src');
    img.src = 'changed-after-fallback.png';
    img.dispatchEvent(new Event('error'));
    expect(img.getAttribute('src')).toBe('changed-after-fallback.png');
    expect(fallback).not.toBe('changed-after-fallback.png');
  });

  it('with SD art off, images have no srcset', async () => {
    const img = await firstImage('0');
    expect(img.hasAttribute('srcset')).toBe(false);
    expect(img.getAttribute('src')).toMatch(/Large\.png$/);
  });
});
