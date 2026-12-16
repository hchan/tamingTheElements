import { describe, expect, it } from 'vitest';
import { domAffectedTests, loadUiSources } from '../../tools/ci/dom-affected-tests';
import { planBuilder } from '../../tools/ci/check-builder';

const src = new Map<string, string>([
  ['src/ui/screens/guide-data.ts', 'export const a = 1;'],
  ['src/ui/screens/guide.ts', "import { a } from './guide-data';"],
  ['src/ui/screens/guide.dom.test.ts', "import { a } from './guide-data';"],
  ['src/ui/screens/menu.dom.test.ts', "import { m } from './menu';"],
  ['src/ui/screens/menu.ts', 'export const m = 1;'],
  ['src/ui/screens/deep.dom.test.ts', "import { g } from './guide';"],
]);

describe('domAffectedTests', () => {
  it('selects the dom tests importing a changed ui data module, directly or transitively', () => {
    expect(domAffectedTests(['src/ui/screens/guide-data.ts'], src)).toEqual(['src/ui/screens/deep.dom.test.ts', 'src/ui/screens/guide.dom.test.ts']);
  });
  it('selects nothing when no ui or game module changed', () => {
    expect(domAffectedTests(['tools/ci/x.ts', 'README.md'], src)).toEqual([]);
  });
  it('planBuilder adds a dom-project step for a changed guide-data.ts', () => {
    const plan = planBuilder(['src/ui/screens/guide-data.ts'], () => true, () => src);
    expect(plan.steps).toContainEqual(['exec', 'vitest', 'run', '--project', 'dom', 'src/ui/screens/deep.dom.test.ts', 'src/ui/screens/guide.dom.test.ts']);
  });
  it('the real tree maps guide-data.ts to guide.dom.test.ts', () => {
    expect(domAffectedTests(['src/ui/screens/guide-data.ts'], loadUiSources())).toContain('src/ui/screens/guide.dom.test.ts');
  });
});
