// Mutation probes: cases added after flipping conditions in tools/ci helpers left their sibling tests green.
import { describe, expect, it } from 'vitest';
import { needsFullLint } from '../../tools/ci/lint-targets';
import { defaultGateLog, gateFastLogText } from '../../tools/ci/gate-fast-log';
import { classifyInfraFailure } from '../../tools/ci/infra-failure';
import { classify } from '../../tools/ci/risk-paths';
import { redBlock } from '../../tools/ci/gate-red';

describe('lint-targets anchors', () => {
  it('a nested eslint config or package.json does not force a full lint', () => {
    expect(needsFullLint(['src/eslint.config.js'])).toBe(false);
    expect(needsFullLint(['packages/relay/package.json'])).toBe(false);
    expect(needsFullLint(['eslint.config.js'])).toBe(true);
  });
});

describe('gate-fast-log edges', () => {
  it('collapses several trailing newlines into one', () => {
    expect(gateFastLogText('out\n\n\n', 0)).toBe('out\ngate:fast exit 0\n');
  });
  it('another gate keeps the literal none as given', () => {
    expect(defaultGateLog('gate:commit', 'none', '/w', 1000, () => 2000)).toBe('none');
  });
});

describe('infra-failure tail window', () => {
  it('sees a signature on the first line of the window and not one line earlier', () => {
    const filler = (n: number): string => 'ok\n'.repeat(n);
    expect(classifyInfraFailure(`tar: Write error\n${filler(38)}`)).toBe('tar: Write error');
    expect(classifyInfraFailure(`tar: Write error\n${filler(39)}`)).toBeUndefined();
  });
});

describe('risk-paths edges', () => {
  it('strips a leading ./ before matching', () => {
    expect(classify(['./src/core/x.ts']).reason).toBe('sim core (src/core): src/core/x.ts');
  });
  it('flags replays, workspace config and depcruise config', () => {
    expect(classify(['src/replays/a.ts']).reason).toContain('net/replay');
    expect(classify(['pnpm-workspace.yaml']).reason).toContain('workspace config');
    expect(classify(['.dependency-cruiser.cjs']).reason).toContain('depcruise config');
  });
});

describe('gate-red block edges', () => {
  const fails = (n: number): string => Array.from({ length: n }, (_, i) => ` FAIL  tests/f${String(i)}.test.ts > t`).join('\n');
  it('default cap is 20 files', () => {
    const lines = redBlock([{ name: 't', out: fails(21) }]).split('\n');
    expect(lines).toContain('  tests/f19.test.ts');
    expect(lines).toContain('  ... and 1 more');
    expect(redBlock([{ name: 't', out: fails(20) }])).not.toContain('more');
  });
  it('recognises .mts and .cts test files', () => {
    expect(redBlock([{ name: 't', out: ' FAIL  tests/a.test.mts > t\n FAIL  tests/b.spec.cts > t' }])).toBe('RED:\n  tests/a.test.mts\n  tests/b.spec.cts\n');
  });
  it('appends the orphan-spec hint after the file list', () => {
    const hint = 'Orphan e2e specs (1) missing from tools/ci/touched-specs.json';
    expect(redBlock([{ name: 't', out: `${fails(1)}\n${hint}` }])).toBe(`RED:\n  tests/f0.test.ts\n${hint}\n`);
  });
});
