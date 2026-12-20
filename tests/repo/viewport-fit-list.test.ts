import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIT_SCREENS, FIT_VIEWPORTS, fitChecked, pageScrolls } from '../e2e/helpers/viewport-fit';
import { repoRoot as root } from './helpers/repo-root';

// router.ts touches the DOM, so read ROUTE_NAMES from its source instead of importing it.
function routeNames(): string[] {
  const src = readFileSync(resolve(root, 'src/ui/router.ts'), 'utf8');
  const block = /export const ROUTE_NAMES = \[([\s\S]*?)\] as const;/.exec(src)?.[1] ?? '';
  return [...block.matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1] ?? '');
}

describe('viewport-fit screen list', () => {
  it('lists every router route exactly once', () => {
    const names = routeNames();
    expect(names.length, 'ROUTE_NAMES not parsed').toBeGreaterThan(10);
    expect(FIT_SCREENS.map((s) => s.route).sort()).toEqual([...names].sort());
  });

  it('every exempt screen carries a reason', () => {
    for (const s of FIT_SCREENS) {
      if (s.exempt !== undefined) expect(s.exempt.trim().length, `${s.route} exempt reason`).toBeGreaterThan(10);
    }
  });

  it('checks the menu, tour, versus, online and settings screens', () => {
    const checked = fitChecked().map((s) => s.route);
    for (const r of ['main', 'tour', 'arcade', 'online', 'settings']) expect(checked).toContain(r);
  });

  it('covers the four desktop viewports including 1280x720', () => {
    expect(FIT_VIEWPORTS).toHaveLength(4);
    expect(FIT_VIEWPORTS).toContainEqual({ width: 1280, height: 720 });
    expect(FIT_VIEWPORTS).toContainEqual({ width: 1900, height: 995 });
  });

  it('detects page scroll', () => {
    expect(pageScrolls({ scrollHeight: 900, clientHeight: 720, innerHeight: 720 })).toBe(true);
    expect(pageScrolls({ scrollHeight: 720, clientHeight: 720, innerHeight: 720 })).toBe(false);
  });
});
