import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALWAYS_GUARDS, failingTests, guardList, guardsRefusal } from '../../tools/ci/mq-add-guards-precheck-pure';
import { MQ_ADD_TOUCHED_GUARDS } from '../../tools/ci/mq-rc';

describe('mq-add touched-guards precheck (pure part)', () => {
  it('always includes the four fast guards, even for no mapped files, de-duplicated and sorted', () => {
    expect(guardList([])).toEqual([...ALWAYS_GUARDS].sort());
    expect(ALWAYS_GUARDS).toHaveLength(4);
    const l = guardList(['tests/repo/zz.test.ts', 'tests/repo/touched-specs.test.ts']);
    expect(l).toContain('tests/repo/zz.test.ts');
    expect(l.filter((t) => t === 'tests/repo/touched-specs.test.ts')).toHaveLength(1);
    expect([...l].sort()).toEqual(l);
  });
  it('refuses a failing result naming the failing tests, never a green or timed-out one', () => {
    const out = ' FAIL  |repo| tests/repo/touched-specs.test.ts > has few orphans\n FAIL  tests/repo/dev-url-switches-doc.test.ts > doc\n';
    expect(failingTests(out)).toEqual(['tests/repo/touched-specs.test.ts > has few orphans', 'tests/repo/dev-url-switches-doc.test.ts > doc']);
    const msg = guardsRefusal('b', { timedOut: false, exitCode: 1, output: out });
    expect(msg).toContain('has few orphans');
    expect(msg).toContain('MQ_ADD_SKIP_GUARDS=1');
    expect(guardsRefusal('b', { timedOut: false, exitCode: 0, output: '' })).toBeUndefined();
    expect(guardsRefusal('b', { timedOut: true, exitCode: 1, output: out })).toBeUndefined();
  });
  it('mq-add.sh wires the runner and the runner exits with the registered code', () => {
    expect(readFileSync('tools/ci/mq-add.sh', 'utf8')).toContain('mq-add-guards-precheck.ts');
    expect(readFileSync('tools/ci/mq-add-guards-precheck.ts', 'utf8')).toContain('process.exit(MQ_ADD_TOUCHED_GUARDS)');
    expect(MQ_ADD_TOUCHED_GUARDS).toBe(85);
  });
});
