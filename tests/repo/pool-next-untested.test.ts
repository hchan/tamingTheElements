import { describe, expect, it } from 'vitest';
import { UNTESTED_CAP, untestedLines, untestedModules } from '../../tools/ci/pool-check-next';

const tree = (o: Record<string, string>): Map<string, string> => new Map(Object.entries(o));

describe('untestedModules (fixture tree)', () => {
  const files = tree({
    'src/game/a/direct.ts': 'export const v = 1;',
    'src/game/a/direct.test.ts': "import { x } from './direct';",
    'src/game/views/pose-layer.ts': 'export const v = 1;',
    'src/game/views/pose-layer-test-kit.ts': "import { p } from './pose-layer';",
    'src/game/views/pose-layer.test.ts': "import { k } from './pose-layer-test-kit';",
    'src/game/b/orphan.ts': "export const o = 1; import { x } from '../a/direct';",
    'src/ui/gap.ts': 'export const v = 1;',
    'src/ui/index.ts': '',
    'tools/ci/tool.ts': 'export const v = 1;',
    'tools/ci/via-tests-dir.ts': 'export const v = 1;',
    'tests/repo/t.test.ts': "import '../../tools/ci/via-tests-dir';",
    'src/core/not-scanned.ts': '',
  });

  it('lists only unimported modules in src/game, src/ui, tools/ci', () => {
    expect(untestedModules(files)).toEqual(['src/game/b/orphan.ts', 'src/ui/gap.ts', 'tools/ci/tool.ts']);
  });

  it('counts a module imported through a test-kit as tested (pose-layer false gap)', () => {
    expect(untestedModules(files)).not.toContain('src/game/views/pose-layer.ts');
  });

  it('an import from an ordinary module does not make the target tested', () => {
    const f = tree({ 'src/ui/a.ts': "export const a = 1; import './b';", 'src/ui/b.ts': 'export const v = 1;', 'src/ui/a.test.ts': "import './a';" });
    expect(untestedModules(f)).toEqual(['src/ui/b.ts']);
  });

  it('a sibling <name>.dom.test.ts or <name>.test.ts counts as tested even without importing it', () => {
    const f = tree({
      'src/ui/screens/pad.ts': 'export const v = 1;', 'src/ui/screens/pad.dom.test.ts': '',
      'src/ui/screens/other.ts': 'export const v = 1;', 'src/ui/screens/other.test.ts': '',
      'src/ui/screens/lone.ts': 'export const v = 1;', 'src/ui/elsewhere/lone.dom.test.ts': '',
    });
    expect(untestedModules(f)).toEqual(['src/ui/screens/lone.ts']);
  });

  it('rule (a): <name>-pure.ts tested, or a tests/repo/*<name>*.test.ts file', () => {
    const f = tree({
      'tools/ci/foo.ts': 'export const v = 1;', 'tools/ci/foo-pure.ts': 'export const p = 1;', 'tools/ci/foo-pure.test.ts': "import './foo-pure';",
      'tools/ci/bar-args.ts': 'export const v = 1;', 'tests/repo/bar-args-cli.test.ts': '',
      'tools/ci/baz.ts': 'export const v = 1;',
    });
    expect(untestedModules(f)).toEqual(['tools/ci/baz.ts']);
  });

  it('rule (b): a tests/repo test mentioning the basename counts, a partial word does not', () => {
    const f = tree({
      'src/game/fun-noise.ts': 'export const v = 1;', 'src/game/noise.ts': 'export const v = 1;',
      'tests/repo/x.test.ts': "readFileSync('src/game/fun-noise.ts')",
    });
    expect(untestedModules(f)).toEqual(['src/game/noise.ts']);
  });

  it('rule (c): no-export wrappers and types-only files are skipped, constants-only stays a candidate', () => {
    const f = tree({
      'tools/ci/run.ts': "import './x'; main();", 'src/game/cine/types.ts': 'export interface T { a: 1 }\nexport type U = T;',
      'src/game/assets/keys.ts': "export const KEY = 'a';",
    });
    expect(untestedModules(f)).toEqual(['src/game/assets/keys.ts']);
  });

  it('a module re-exported by a tested module (export ... from) counts as tested; a plain import does not', () => {
    const f = tree({
      'src/ui/facade.ts': "export { v } from './inner'; export * from './inner2';", 'src/ui/inner.ts': 'export const v = 1;', 'src/ui/inner2.ts': 'export const w = 1;',
      'src/ui/facade.test.ts': "import { v } from './facade';", 'src/ui/plain.ts': 'export const p = 1;',
    });
    expect(untestedModules(f)).toEqual(['src/ui/plain.ts']);
  });

  it('--all prints every untested path, default stays capped', () => {
    const many = Array.from({ length: UNTESTED_CAP + 2 }, (_, i) => `src/ui/m${String(i)}.ts`);
    expect(untestedLines(many, true)).toHaveLength(UNTESTED_CAP + 2);
    expect(untestedLines(many, true).some((l) => l.includes('more'))).toBe(false);
  });

  it('formats and caps lines', () => {
    expect(untestedLines(['src/ui/gap.ts'])).toEqual(['untested src/ui/gap.ts [small]']);
    const many = Array.from({ length: UNTESTED_CAP + 2 }, (_, i) => `src/ui/m${String(i)}.ts`);
    expect(untestedLines(many)).toHaveLength(UNTESTED_CAP + 1);
    expect(untestedLines(many).at(-1)).toBe('untested: 2 more');
  });
});
