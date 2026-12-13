import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import E2eReporter, { lastStepOf, resolveSha } from '../../tools/ci/e2e-reporter';

const dir = join(process.cwd(), '.scratch', 'e2e-reporter-test', String(process.pid));
const step = (title: string, extra: object = {}): never => ({ title, category: 'pw:api', steps: [], ...extra }) as never;
const result = (status: string, retry: number, err?: string): never =>
  ({ status, retry, duration: 5, steps: [step('click'), step('wait', { error: { message: 'x' } })], attachments: [{ name: 'trace', path: join(dir, 't.zip') }], stderr: [], error: err ? { message: err } : undefined }) as never;
const test = (results: unknown[], outcome: string): never =>
  ({ title: 'opens the menu', tags: [], location: { file: join(process.cwd(), 'tests/e2e/menu.spec.ts'), line: 3 }, results, outcome: () => outcome }) as never;

describe('lastStepOf', () => {
  it('prefers the failing step, else the last leaf', () => {
    expect(lastStepOf([step('a'), step('b', { error: {} }), step('c')] as never)).toBe('b');
    expect(lastStepOf([step('a'), step('c')] as never)).toBe('c');
  });
});

describe('E2eReporter', () => {
  it('writes one jsonl line per attempt and a report.md', () => {
    mkdirSync(dir, { recursive: true });
    process.env['TTE_REPORT_DIR'] = dir;
    const rep = new E2eReporter();
    const failed = [result('failed', 0, 'boom\nmore'), result('failed', 1, 'boom')];
    const t = test(failed, 'unexpected');
    rep.onBegin({ workers: 1, projects: [{ retries: 1 }] } as never, { allTests: () => [t] } as never);
    rep.onTestEnd(t, failed[0] as never);
    rep.onTestEnd(t, failed[1] as never);
    rep.onEnd({ status: 'failed', duration: 10 } as never);
    const lines = readFileSync(join(dir, 'results.jsonl'), 'utf8').trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[1] ?? '{}')).toMatchObject({ retry: 1, status: 'failed', error: 'boom' });
    expect(existsSync(join(dir, 'report.md'))).toBe(true);
    expect(readFileSync(join(dir, 'report.md'), 'utf8')).toMatch(/^VERDICT: /);
  });

  it('lists multi-line errors and screenshot artifacts in report.md', () => {
    mkdirSync(dir, { recursive: true });
    process.env['TTE_REPORT_DIR'] = dir;
    const rep = new E2eReporter();
    const r = { ...(result('failed', 0, 'first\nsecond line') as object), attachments: [{ name: 'screenshot', path: join(dir, 's.png') }] } as never;
    const t = test([r], 'unexpected');
    rep.onBegin({ workers: 1, projects: [{ retries: 0 }] } as never, { allTests: () => [t] } as never);
    rep.onEnd({ status: 'failed', duration: 1 } as never);
    const md = readFileSync(join(dir, 'report.md'), 'utf8');
    expect(md).toContain('  second line');
    expect(md).toContain('- artifacts: s.png');
  });

  it('tolerates a minimal TestCase without location, tags or results, and warns nothing', () => {
    mkdirSync(dir, { recursive: true });
    process.env['TTE_REPORT_DIR'] = dir;
    const writes: string[] = [];
    const orig = process.stderr.write.bind(process.stderr);
    process.stderr.write = (c: string | Uint8Array): boolean => {
      writes.push(String(c));
      return true;
    };
    try {
      const rep = new E2eReporter();
      const t = { title: 'bare', outcome: () => 'unexpected' } as never;
      rep.onBegin({ workers: 1, projects: [] } as never, { allTests: () => [t] } as never);
      rep.onTestEnd(t, { status: 'failed', retry: 0, duration: 1 } as never);
      rep.onEnd({ status: 'failed', duration: 1 } as never);
    } finally {
      process.stderr.write = orig;
    }
    expect(writes.filter((w) => w.startsWith('e2e-reporter:'))).toEqual([]);
    const line = JSON.parse(readFileSync(join(dir, 'results.jsonl'), 'utf8').trim().split('\n').pop() ?? '{}') as { title: string; file: string };
    expect(line).toMatchObject({ title: 'bare', file: '' });
  });

  it('never throws out of a hook', () => {
    const rep = new E2eReporter();
    expect(() => { rep.onTestEnd({} as never, {} as never); }).not.toThrow();
    expect(() => { rep.onEnd({ status: 'passed', duration: 1 } as never); }).not.toThrow();
  });
});

describe('resolveSha', () => {
  it('prefers the env sha, then git, else unknown with one warning', () => {
    const warns: string[] = [];
    expect(resolveSha('abc', () => 'zzz', (m) => warns.push(m))).toBe('abc');
    expect(resolveSha('', () => 'def\n', (m) => warns.push(m))).toBe('def');
    expect(warns).toEqual([]);
    expect(resolveSha(undefined, () => '', (m) => warns.push(m))).toBe('unknown');
    expect(resolveSha(undefined, () => { throw new Error('no git'); }, (m) => warns.push(m))).toBe('unknown');
    expect(warns).toHaveLength(2);
  });
});
