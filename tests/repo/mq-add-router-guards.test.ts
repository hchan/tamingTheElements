import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dirtyRefusal, dirtyWorktreeNote, parseArgs } from '../../tools/ci/e2e-route';
import { deletedTestsMessage } from '../../tools/ci/merge-queue-pure';
import { lastRanOnLine, NO_RAN_ON, ranOnReport } from '../../tools/ci/mq-add-ran-on';
import { testDeleteHint } from '../../tools/ci/mq-add-test-delete-pure';
import { EXIT_DELETED_TESTS } from '../../tools/ci/mq-rc';

// idea mq-add-router-guards-1220
describe('mq-add refuses a test-deleting branch the runner would drop with rc=9', () => {
  it('refuses with a clear message using the runner predicate', () => {
    const msg = testDeleteHint('b', ['tests/repo/a.test.ts'], 'Tidy docs');
    expect(msg).toContain('REFUSED');
    expect(msg).toContain('NOT queued');
    expect(deletedTestsMessage('b', ['tests/repo/a.test.ts'], 'Tidy docs')).toBeDefined();
    expect(testDeleteHint('b', ['tests/repo/a.test.ts'], 'Split a.test.ts')).toBeUndefined();
  });
  it('mq-add.sh exits with the runner rc on that refusal and the CLI exits with it', () => {
    const sh = readFileSync('tools/ci/mq-add.sh', 'utf8');
    expect(sh).toMatch(/mq-add-test-delete-hint\.ts[^\n]*\n\[ "\$\?" = 0 \] \|\| exit 9/);
    expect(EXIT_DELETED_TESTS).toBe(9);
    expect(readFileSync('tools/ci/mq-add-test-delete-hint.ts', 'utf8')).toContain('process.exit(EXIT_DELETED_TESTS)');
  });
});

describe('mq-add ran-on line', () => {
  it('picks the last ran-on line in a log', () => {
    expect(lastRanOnLine('x\ne2e ran on: PC (job 1) -> exit 1\nnoise\ne2e ran on: PC (job 2) -> exit 0\n')).toBe('e2e ran on: PC (job 2) -> exit 0');
    expect(lastRanOnLine('nothing')).toBeUndefined();
  });
  it('reads .scratch logs, else the result json, else says none found', () => {
    const d = (mkdirSync(resolve('.scratch'), { recursive: true }), mkdtempSync(join(resolve('.scratch'), 'mqran-')));
    expect(ranOnReport(d)).toBe(NO_RAN_ON);
    mkdirSync(join(d, '.scratch'));
    writeFileSync(join(d, '.scratch', 'e2e-result.json'), JSON.stringify({ code: 0, machine: 'pc', lane: 'short', runSha: 'abcdef0123456' }));
    expect(ranOnReport(d)).toContain('e2e ran on: PC (short lane, sha abcdef0) -> exit 0');
    writeFileSync(join(d, '.scratch', 'e2e.log'), 'e2e ran on: PC (job 9, short lane) -> exit 0\n');
    expect(ranOnReport(d)).toBe('mq-add: latest e2e ran on: PC (job 9, short lane) -> exit 0');
  });
  it('mq-add.sh prints it after queueing', () => {
    const sh = readFileSync('tools/ci/mq-add.sh', 'utf8');
    expect(sh.indexOf('mq-add-ran-on.ts')).toBeGreaterThan(sh.indexOf('mq-add: queued $branch'));
  });
});

describe('router refuses a dirty worktree without --allow-dirty', () => {
  const note = dirtyWorktreeNote(' M src/a.ts\n');
  it('refuses a short run, allows --allow-dirty, the full lane and a clean tree', () => {
    expect(dirtyRefusal(note, parseArgs(['run', '--', 'x.spec.ts']))).toMatch(/refusing to queue.*--allow-dirty/);
    expect(dirtyRefusal(note, parseArgs(['run', '--allow-dirty', '--', 'x.spec.ts']))).toBeUndefined();
    expect(dirtyRefusal(note, parseArgs(['run', '--full']))).toBeUndefined();
    expect(dirtyRefusal(undefined, parseArgs(['run']))).toBeUndefined();
  });
  it('--allow-dirty is not forwarded to Playwright', () => {
    expect(parseArgs(['run', '--allow-dirty', 'x.spec.ts']).rest).toEqual(['x.spec.ts']);
  });
});
