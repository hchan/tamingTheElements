import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { checkLongGate, parseCliArgs } from '../../tools/ci/deploy-pages';

mkdirSync('.scratch', { recursive: true });
const dir = mkdtempSync(join('.scratch', 'long-gate-shape-'));
afterEach(() => vi.restoreAllMocks());
afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

function warnings(content: string): string[] {
  const f = join(dir, 'status.json');
  writeFileSync(f, content);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  checkLongGate(parseCliArgs([]), f);
  return warn.mock.calls.map((c) => String(c[0]));
}

describe('checkLongGate status file shape', () => {
  it.each(['null', '[]', '42', '"x"'])('%s gives the no-lastGood problem, no TypeError', (content) => {
    const w = warnings(content);
    expect(w.join('\n')).toContain('the long gate has no lastGood recorded');
  });
  it.each(['{not json', '', '{"enforce":false,'])('an existing but unparsable status file (%j) throws even in shadow mode', (content) => {
    const f = join(dir, 'corrupt.json');
    writeFileSync(f, content);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(() => { checkLongGate(parseCliArgs([]), f); }).toThrow(/unparsable/);
  });
  it('a missing status file still only warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    checkLongGate(parseCliArgs([]), join(dir, 'absent.json'));
    expect(warn.mock.calls.map((c) => String(c[0])).join('\n')).toContain('no lastGood recorded');
  });
  it('an enforcing object without lastGood still refuses', () => {
    const f = join(dir, 'enforce.json');
    writeFileSync(f, '{"enforce":true}');
    expect(() => { checkLongGate(parseCliArgs([]), f); }).toThrow(/no lastGood recorded/);
  });
});
