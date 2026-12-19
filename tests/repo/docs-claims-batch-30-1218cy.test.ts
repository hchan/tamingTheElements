import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
const archive = read('docs/legacy/ARCHIVE.md');
const tester = read('docs/TESTER-MODE.md');

describe('docs/legacy/ARCHIVE.md claims', () => {
  it('names the legacy tag and the retirement date', () => {
    expect(archive).toContain('legacy-crafty-1.0');
    expect(archive).toContain('2026-11-10');
  });
  it('oracle:restore and test:oracle scripts match the doc', () => {
    expect(pkg.scripts['oracle:restore']).toBe('tsx tools/oracle/restore.ts');
    expect(pkg.scripts['test:oracle']).toBe('vitest run --project oracle');
  });
  it('assets:build script and extract-legacy-manifest tool exist', () => {
    expect(archive).toContain('pnpm assets:build');
    expect(pkg.scripts['assets:build']).toBe('tsx tools/assets/build-assets.ts');
    expect(existsSync('tools/assets/extract-legacy-manifest.ts')).toBe(true);
  });
  it('restore excludes user.properties and honours TTE_ORACLE_DIR', () => {
    const plan = read('tools/oracle/restore-plan.ts');
    expect(plan).toContain("ORACLE_EXCLUDE = 'war/WEB-INF/user.properties'");
    expect(plan).toContain("env['TTE_ORACLE_DIR']");
  });
  it('.oracle/ is gitignored', () => {
    expect(read('.gitignore').split('\n')).toContain('.oracle/');
  });
  it('legacy fixture dirs and the fixtures test exist', () => {
    expect(existsSync('tests/fixtures/legacy')).toBe(true);
    expect(existsSync('tests/legacy/fixtures.test.ts')).toBe(true);
    expect(existsSync('src/testing/legacy/load-legacy.ts')).toBe(true);
  });
  it('accepted differences U14 and U15 are rows in PARITY.md; END_DELAY_MS is 1200', () => {
    const parity = read('docs/PARITY.md');
    expect(parity).toMatch(/^\| U14 \|/m);
    expect(parity).toMatch(/^\| U15 \|/m);
    expect(read('src/game/scenes/arena-match-end.ts')).toContain('const END_DELAY_MS = 1200;');
  });
  it('the cited PARITY test files exist', () => {
    expect(existsSync('tests/oracle/known-bugs.characterization.test.ts')).toBe(true);
    expect(existsSync('src/game/platform/input/bindings.test.ts')).toBe(true);
  });
});

describe('docs/TESTER-MODE.md claims', () => {
  it('documents the Konami code and the dev-only ?cheats=1 flag', () => {
    expect(tester).toContain('Up Up Down Down Left Right Left Right B A');
    expect(tester).toContain('`?cheats=1`');
    expect(tester).toContain('dev and test builds only (never production)');
  });
  it('cheat code lives in src/core/tester and the testerCapture flag exists', () => {
    expect(tester).toContain('`src/core/tester/`');
    expect(existsSync('src/core/tester/cheats.ts')).toBe(true);
    expect(existsSync('src/core/tester/save-edits.ts')).toBe(true);
    expect(read('src/core/flags.ts')).toContain('readonly testerCapture: boolean;');
  });
  it('replays flagged cheats are refused by the verifier', () => {
    expect(tester).toContain('`cheats: true`');
    expect(pkg.scripts['replay:verify']).toBe('tsx tools/replay-verify.ts');
    expect(read('src/core/replay/player.ts')).toContain('recorded in tester mode (cheats)');
  });
  it('Full cheat levels use the 5/10/15 XP thresholds', () => {
    expect(tester).toContain('level 15');
    expect(read('src/core/tester/save-edits.ts')).toContain('levels 5/10/15 start at XP 5/20/50');
  });
  it('last boss Eternal Void is covered by the tester tests', () => {
    expect(tester).toContain('Eternal Void');
    expect(read('src/core/tester/tester.test.ts')).toContain("toContain('Eternal Void')");
  });
});
