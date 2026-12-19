import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string): string => readFileSync(join(root, p), 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

function walk(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(join(root, dir))) {
    const rel = `${dir}/${n}`;
    if (statSync(join(root, rel)).isDirectory()) walk(rel, out);
    else if (rel.endsWith('.ts')) out.push(rel);
  }
  return out;
}
const srcText = walk('src').map((f) => read(f));
const srcHas = (s: string): boolean => srcText.some((t) => t.includes(s));

describe('docs/ACCESSIBILITY.md claims (batch 27)', () => {
  const doc = read('docs/ACCESSIBILITY.md');

  it('names audit and keyboard specs that exist', () => {
    for (const f of ['tests/e2e/a11y.spec.ts', 'tests/e2e/keyboard.spec.ts', 'tests/e2e/arcade.spec.ts']) {
      expect(doc).toContain(f);
      expect(existsSync(join(root, f)), f).toBe(true);
    }
  });

  it('routeTitle lives in src/ui/router.ts', () => {
    expect(doc).toContain('routeTitle');
    expect(read('src/ui/router.ts')).toContain('routeTitle');
  });

  it('backHash lives in src/ui/keyboard.ts', () => {
    expect(doc).toContain('backHash');
    expect(read('src/ui/keyboard.ts')).toContain('backHash');
  });

  it('prefs logic exports resolvePrefs and applyPrefsToSave', () => {
    const t = read('src/game/platform/a11y/prefs.ts');
    expect(t).toMatch(/export function resolvePrefs/);
    expect(t).toMatch(/export function applyPrefsToSave/);
  });

  it('health cue helpers exist in hud/bars.ts', () => {
    const t = read('src/game/hud/bars.ts');
    expect(t).toMatch(/export function healthCue/);
    expect(t).toMatch(/export function dashSegments/);
  });

  it('initAccessibility is defined and called in app/main.ts', () => {
    const t = read('src/game/app/main.ts');
    expect(t).toMatch(/function initAccessibility\(/);
    expect(t).toMatch(/^\s*initAccessibility\(\);/m);
  });

  it('data-reduce-motion and data-high-contrast attributes are set in src', () => {
    expect(srcHas('data-reduce-motion') || srcHas('reduceMotion')).toBe(true);
    expect(srcHas('highContrast')).toBe(true);
  });

  it('phoneBoost is exported from boot/viewport', () => {
    expect(read('src/game/boot/viewport.ts')).toMatch(/export (function|const) phoneBoost/);
  });

  it('cited HUD sources and the Tab-reservation test exist', () => {
    for (const f of [
      'src/game/hud/buffs.ts',
      'src/game/scenes/Hud.ts',
      'src/game/hud/arcade-hud.ts',
      'src/game/fx/aim-view.ts',
      'src/game/hud/round-view.ts',
      'src/game/input/keyboard-agent-tab.dom.test.ts',
    ]) {
      expect(doc, f).toContain((f.split('/').pop() ?? '').replace(/\.ts$/, ''));
      expect(existsSync(join(root, f)), f).toBe(true);
    }
  });
});

describe('docs/BRANCHING.md claims (batch 27)', () => {
  const doc = read('docs/BRANCHING.md');

  it('per-merge check scripts exist in package.json', () => {
    expect(doc).toContain('pnpm gate:fast');
    for (const s of ['gate:fast', 'lint', 'typecheck', 'test', 'build', 'depcruise']) {
      expect(scripts[s], s).toBeTruthy();
    }
    expect(existsSync(join(root, 'tools/ci/gate-fast-entry.ts'))).toBe(true);
  });

  it('wp-implementer step 1 merges main', () => {
    expect(doc).toContain('.claude/agents/wp-implementer.md');
    expect(read('.claude/agents/wp-implementer.md')).toContain('git merge main');
  });

  it('size and age limits are 400 lines and a day', () => {
    expect(doc).toMatch(/about \*\*400 changed lines of code\*\*/);
    expect(doc).toContain('under 24 hours and 400 lines of code');
  });

  it('revert uses git revert -m 1 and linked docs exist', () => {
    expect(doc).toContain('`git revert -m 1 <merge>`');
    expect(existsSync(join(root, 'docs/TESTING.md'))).toBe(true);
    expect(doc).toContain('[TESTING.md](TESTING.md)');
  });
});
