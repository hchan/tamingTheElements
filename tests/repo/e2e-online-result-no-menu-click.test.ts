import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// online-result.spec.ts runs short matches (?matchticks=N); the #quickMenu icon hides when the match ends, so a click on it in the shared
// helper times out when the end lands first (3 of 30 PC runs, ideas/done/quickmenu-click-flake-1216.md).
export function clicksQuickMenu(src: string): boolean {
  return /locator\(\s*['"]#quickMenu['"]\s*\)\s*\.click\(/.test(src);
}

describe('online-result spec and the match menu icon', () => {
  it('detects a click on the icon', () => {
    expect(clicksQuickMenu("await p.locator('#quickMenu').click();")).toBe(true);
    expect(clicksQuickMenu("await expect(p.locator('#quickMenu')).toBeVisible();")).toBe(false);
  });
  it('does not click the icon', () => {
    expect(clicksQuickMenu(readFileSync(join(__dirname, '..', 'e2e', 'online-result.spec.ts'), 'utf8'))).toBe(false);
  });
});
