import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The data-sub line under the big Online buttons is player-facing text: never below 14 px.
describe('online-screen.css minimum text', () => {
  const css = readFileSync('src/ui/styles/online-screen.css', 'utf8');
  it('keeps the onlineBig sub-label at 14px or more', () => {
    const m = /button\.onlineBig::after\s*\{([^}]*)\}/.exec(css);
    expect(m).not.toBeNull();
    expect(m?.[1]).toMatch(/font-size:\s*max\(14px,\s*0\.72em\)/);
  });
});
