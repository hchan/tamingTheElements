/** An error's own message is for the console: no screen is built from one. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Developer-only: the Game Master route exists in dev and test builds alone. */
const DEV_ONLY = ['src/ui/screens/game-master.ts'];

const RAW = /(showErrorScreen\(|fail\(|textContent\s*=|saveError\s*=).*(\.message : String\(|JSON\.stringify\([rw]\.error)/;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const path = join(dir, d.name);
    if (d.isDirectory()) return sources(path);
    return path.endsWith('.ts') && !path.endsWith('.test.ts') ? [path] : [];
  });
}

describe('player screens', () => {
  it('never print a raw error', () => {
    const bad = [...sources('src/game'), ...sources('src/ui')]
      .filter((f) => !DEV_ONLY.includes(f))
      .flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (RAW.test(l) ? [`${f}:${String(i + 1)}`] : [])));
    expect(bad).toEqual([]);
  });
});
