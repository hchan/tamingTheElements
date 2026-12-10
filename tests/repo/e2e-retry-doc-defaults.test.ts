import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { retryOpts } from '../../tools/ci/e2e-retry';

const doc = readFileSync('docs/TESTING.md', 'utf8');
const route = readFileSync('tools/ci/e2e-route.ts', 'utf8');
const quote = (re: RegExp): number => {
  const m = re.exec(doc);
  if (!m) throw new Error(`docs/TESTING.md no longer matches ${String(re)}`);
  return Number(m[1]);
};

describe('e2e retry defaults match docs/TESTING.md', () => {
  const o = retryOpts({}, () => Promise.resolve(), () => {});
  it('quotes the outer retry count default', () => {
    expect(quote(/`TTE_E2E_RETRY_89` extra attempts \(default (\d+),/)).toBe(o.retries);
  });
  it('quotes the outer wait default', () => {
    expect(quote(/`TTE_E2E_RETRY_89_WAIT_SEC` between them \(default (\d+)\)/)).toBe(o.waitSec);
  });
  it('quotes the router-level wait default and the router uses that constant', () => {
    const docSec = quote(/`TTE_E2E_RETRY_89_SEC`, default (\d+)/);
    expect(/^const RETRY_89_SEC = (\d+);/m.exec(route)?.[1]).toBe(String(docSec));
    expect(route).toContain("num(env['TTE_E2E_RETRY_89_SEC'], RETRY_89_SEC)");
  });
});
