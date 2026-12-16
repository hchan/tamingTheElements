import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TITLE_PATH, arenaPath } from '../../src/game/platform/splash-art';

const ASSETS = 'public/assets';
const readJson = (p: string): unknown => JSON.parse(readFileSync(`${ASSETS}/${p}`, 'utf8'));

describe('splash art URLs', () => {
  it('every splash.json cell exists on disk under public/assets', () => {
    const index = readJson('img/splash/splash.json') as Record<string, Record<string, string>>;
    const urls = Object.values(index).flatMap((cells) => Object.values(cells));
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u, 'splash url').toMatch(/^img\/splash\/\S+\.(png|webp|jpg)$/);
    for (const u of urls) expect(existsSync(`${ASSETS}/${u}`), u).toBe(true);
  });
  it('every arena-art index url and every helper fallback exists on disk', () => {
    const idx = readJson('img/arena-art/index.json') as { images: Record<string, { url: string }> };
    for (const e of Object.values(idx.images)) expect(existsSync(`${ASSETS}/${e.url}`), e.url).toBe(true);
    for (const el of ['fire', 'water', 'earth', 'air'] as const) expect(existsSync(`${ASSETS}/${arenaPath(el)}`), el).toBe(true);
    expect(existsSync(`${ASSETS}/${TITLE_PATH}`)).toBe(true);
  });
});
