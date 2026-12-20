import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaMdFiles } from './ideas-folders';

/** Done bug ideas filed on or after this date must name a test or spec path in their Outcome (older ones are grandfathered). */
export const BUG_TEST_RULE_FROM = '2026-12-19';

/** Returns a problem string for one idea's text, or '' when it is fine or out of scope. */
export function bugIdeaProblem(text: string): string {
  const fm = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  if (!/^class:\s*bug\s*$/m.test(fm)) return '';
  const added = /^added:\s*(\d{4}-\d{2}-\d{2})/m.exec(fm)?.[1] ?? '';
  if (added < BUG_TEST_RULE_FROM) return '';
  const outcome = /^## Outcome[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text)?.[1];
  if (outcome === undefined) return 'no Outcome section';
  const named = outcome.match(/[\w./-]+\.(?:ts|tsx|js|py)\b/g) ?? [];
  return named.some((p) => /test|spec/.test(p)) ? '' : 'Outcome names no test or spec path';
}

const fm = (extra: string): string =>
  `---\nstatus: done\nclass: bug\nadded: 2026-12-19\n${extra}---\n# x\n`;

describe('bugIdeaProblem', () => {
  it('fails a bug idea with no Outcome', () => {
    expect(bugIdeaProblem(fm(''))).toBe('no Outcome section');
  });
  it('fails an Outcome without a test path', () => {
    expect(bugIdeaProblem(fm('') + '## Outcome\n- fixed src/ui/hotbar.ts\n')).not.toBe('');
  });
  it('passes an Outcome naming a test path', () => {
    expect(
      bugIdeaProblem(fm('') + '## Outcome\n- pinned by tests/repo/strip-facing.test.ts\n'),
    ).toBe('');
  });
  it('grandfathers older and non-bug ideas', () => {
    expect(bugIdeaProblem(fm('').replace('2026-12-19', '2026-12-01'))).toBe('');
    expect(bugIdeaProblem(fm('').replace('class: bug', 'class: process'))).toBe('');
  });
});

describe('ideas/done bug ideas', () => {
  const dir = resolve(import.meta.dirname, '../../ideas');
  it('every new done bug idea names a test or spec path in its Outcome', () => {
    const bad = ideaMdFiles(dir, 'done')
      .map((f) => [f, bugIdeaProblem(readFileSync(resolve(dir, 'done', f), 'utf8'))] as const)
      .filter(([, p]) => p !== '');
    expect(bad).toEqual([]);
  });
});
