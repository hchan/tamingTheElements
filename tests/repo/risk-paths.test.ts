import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classify } from '../../tools/ci/risk-paths';
import { repoRoot } from './helpers/repo-root';

const risky: Array<[string, string]> = [
  ['src/core/sim/step.ts', 'sim core'],
  ['src/core/version.ts', 'sim core'],
  ['tests/fixtures/replays/a.json', 'replay'],
  ['tests/fixtures/balance/baseline.json', 'balance baseline'],
  ['tests/fixtures/ai/x.json', 'test fixtures'],
  ['src/game/net/relay.ts', 'net/replay'],
  ['tools/ci/gate.ts', 'tools/ci'],
  ['package.json', 'package.json'],
  ['pnpm-lock.yaml', 'lockfile'],
  ['vite.config.ts', 'tool config'],
  ['vitest.config.ts', 'tool config'],
  ['eslint.config.js', 'tool config'],
  ['tsconfig.app.json', 'tsconfig'],
  ['packages/relay/package.json', 'package.json'],
  ['packages/relay/tsconfig.json', 'tsconfig'],
  ['.claude/settings.json', '.claude'],
  ['.github/workflows/x.yml', 'workflow'],
];
const safe = ['src/ui/screens/menu.ts', 'docs/TESTING.md', 'ideas/x.md', 'src/game/scenes/arena.ts', 'tests/e2e/a.spec.ts'];

describe('classify', () => {
  it.each(risky)('%s is risky', (p, why) => {
    const v = classify([p]);
    expect(v.risk).toBe('risky');
    expect(v.reason).toContain(why);
    expect(v.reason).toContain(p);
  });
  it.each(safe)('%s is safe', (p) => {
    expect(classify([p]).risk).toBe('safe');
  });
  it('one risky path among safe ones makes it risky; empty is safe', () => {
    expect(classify([...safe, 'src/core/rng.ts']).risk).toBe('risky');
    expect(classify([]).risk).toBe('safe');
  });
  it('gitignores .claude/*.on', () => {
    const gi = readFileSync(join(repoRoot, '.gitignore'), 'utf8');
    expect(gi.split('\n')).toContain('.claude/*.on');
  });
});
