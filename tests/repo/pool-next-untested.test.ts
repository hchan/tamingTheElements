import { describe, expect, it } from 'vitest';
import { UNTESTED_CAP, untestedLines, untestedModules } from '../../tools/ci/pool-check-next';

const tree = (o: Record<string, string>): Map<string, string> => new Map(Object.entries(o));

describe('untestedModules (fixture tree)', () => {
  const files = tree({
    'src/game/a/direct.ts': '',
    'src/game/a/direct.test.ts': "import { x } from './direct';",
    'src/game/views/pose-layer.ts': '',
    'src/game/views/pose-layer-test-kit.ts': "import { p } from './pose-layer';",
    'src/game/views/pose-layer.test.ts': "import { k } from './pose-layer-test-kit';",
    'src/game/b/orphan.ts': "import { x } from '../a/direct';",
    'src/ui/gap.ts': '',
    'src/ui/index.ts': '',
    'tools/ci/tool.ts': '',
    'tools/ci/via-tests-dir.ts': '',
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
    const f = tree({ 'src/ui/a.ts': "import './b';", 'src/ui/b.ts': '', 'src/ui/a.test.ts': "import './a';" });
    expect(untestedModules(f)).toEqual(['src/ui/b.ts']);
  });

  it('a sibling <name>.dom.test.ts or <name>.test.ts counts as tested even without importing it', () => {
    const f = tree({
      'src/ui/screens/pad.ts': '', 'src/ui/screens/pad.dom.test.ts': '',
      'src/ui/screens/other.ts': '', 'src/ui/screens/other.test.ts': '',
      'src/ui/screens/lone.ts': '', 'src/ui/elsewhere/lone.dom.test.ts': '',
    });
    expect(untestedModules(f)).toEqual(['src/ui/screens/lone.ts']);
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
