import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

// Pins checkable claims of docs/TESTER-MODE.md against the live code (docs are not edited; drift shows as a failing test).
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const doc = read('docs/TESTER-MODE.md');

describe('docs/TESTER-MODE.md claims', () => {
  it('names tester sources that exist', () => {
    expect(doc).toContain('src/core/tester/');
    for (const f of ['src/core/tester/cheats.ts', 'src/core/tester/save-edits.ts', 'src/ui/tester/panel.ts', 'src/ui/tester/code.ts']) {
      expect(existsSync(resolve(root, f)), f).toBe(true);
    }
  });

  it('the Konami code is Up Up Down Down Left Right Left Right B A', () => {
    expect(doc).toContain('Up Up Down Down Left Right Left Right B A');
    const code = read('src/ui/tester/code.ts');
    const start = code.indexOf('KONAMI: readonly string[] = [');
    const seq = [...code.slice(start, code.indexOf('];', start)).matchAll(/'(\w+)'/g)].map((m) => m[1]);
    expect(seq).toEqual(['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']);
  });

  it('?cheats=1 is parsed by the flags module and the doc limits it to dev and test builds', () => {
    expect(doc).toMatch(/\?cheats=1.*dev and test builds only/s);
    expect(read('src/game/platform/flags.ts')).toMatch(/cheats:\s*q\.get\('cheats'\) === '1'/);
  });

  it('every button and option label the doc quotes exists in the UI sources', () => {
    const ui = ['src/ui/tester/panel.ts', 'src/ui/tester/panel-options.ts', 'src/ui/screens/settings-sections.ts'].map(read).join('\n');
    for (const label of [
      'Tester options',
      'Cheats',
      'Turn tester mode off',
      'Add every race to the garrison',
      'Full cheat',
      'Unlock full garrison',
      'Instant swap',
      'God mode',
      'Keep cheat progress',
      'TESTER MODE',
    ]) {
      expect(doc, `doc mentions ${label}`).toContain(label);
      expect(ui, `UI has ${label}`).toContain(label);
    }
  });

  it('the in-battle cheats are the five ArenaCheat values and their buttons exist', () => {
    const cheats = read('src/core/tester/cheats.ts');
    for (const c of ['myHp25', 'enemyHp25', 'win', 'freezeEnemy', 'captureWin']) expect(cheats).toContain(`'${c}'`);
    const panel = read('src/ui/tester/panel.ts');
    for (const label of ['My HP to 25%', 'Enemy HP to 25%', 'I win', 'Freeze enemy', 'Snag win']) {
      expect(doc, label).toContain(label);
      expect(panel, label).toContain(label);
    }
  });

  it('the level buttons are +1 and to 5, 10 and 15; chapters stop at 5', () => {
    expect(doc).toContain('Level +1 / to 5 / to 10 / to 15');
    const panel = read('src/ui/tester/panel.ts');
    for (const l of ['Level +1', 'Level to 5', 'Level to 10', 'Level to 15']) expect(panel).toContain(l);
    expect(doc).toContain('capped at 5');
    expect(read('src/core/tester/save-edits.ts')).toMatch(/LAST_CHAPTER = 5;/);
  });

  it('the legacy Shift keys are documented and gated on tester mode in arena input', () => {
    for (const key of ['Shift-Q', 'Shift-X', 'Shift-C']) expect(doc).toContain(key);
    expect(read('src/game/scenes/arena-input.ts')).toMatch(/cheatsEnabled:\s*launch\.tester !== undefined/);
  });

  it('the testerCapture sim flag exists in src/core', () => {
    expect(doc).toContain('testerCapture');
    expect(read('src/core/flags.ts')).toContain('testerCapture');
  });

  it('cheat replays are flagged and replay:verify exists as a script', () => {
    expect(doc).toContain('cheats: true');
    expect(doc).toMatch(/replay:verify/);
    expect(read('package.json')).toContain('"replay:verify"');
  });
});
