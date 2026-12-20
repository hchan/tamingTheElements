import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ideaMdFiles } from './ideas-folders';

/** A done `class: visual` idea (added on/after the cutoff) must name a real-game screenshot in its Outcome. */
const dir = resolve(import.meta.dirname, '../../ideas');
export const VISUAL_CUTOFF = '2026-12-19';
const SHOT = /(?:docs\/qa\/|\.scratch\/shots\/|[\w./-]*nightly[\w./-]*\/)[\w./-]*\.png\b/;

/** Returns a problem string for a done idea's text, or '' when it is fine or not in scope. */
export function visualEvidenceProblem(text: string): string {
  const fm = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  if (!/^class:\s*visual\s*$/m.test(fm)) return '';
  const added = /^added:\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(fm)?.[1] ?? '';
  if (added < VISUAL_CUTOFF) return '';
  const outcome = /^#{1,6}\s*Outcome\b[^\n]*\n([\s\S]*?)(?=^#{1,6}\s|(?![\s\S]))/m.exec(text)?.[1] ?? '';
  return SHOT.test(outcome) ? '' : 'Outcome names no screenshot .png path (docs/qa/, .scratch/shots/ or a nightly artefact dir)';
}

const mk = (fm: string, body: string): string => `---\nstatus: done\n${fm}\n---\n\n# T\n\n${body}\n`;

describe('visual ideas carry screenshot evidence', () => {
  it('every done class: visual idea names a screenshot in its Outcome', () => {
    const bad = ideaMdFiles(dir, 'done')
      .map((f) => [f, visualEvidenceProblem(readFileSync(resolve(dir, 'done', f), 'utf8'))] as const)
      .filter(([, p]) => p);
    expect(bad).toEqual([]);
  });
  it('fails a synthetic visual idea without a screenshot path', () => {
    expect(visualEvidenceProblem(mk('class: visual\nadded: 2026-12-20', '## Outcome\n\nUnit tests pass.'))).not.toBe('');
    expect(visualEvidenceProblem(mk('class: visual\nadded: 2026-12-20', '## Outcome\n\nSee docs/qa/x.md'))).not.toBe('');
  });
  it('passes with a screenshot path, an old idea, or another class', () => {
    expect(visualEvidenceProblem(mk('class: visual\nadded: 2026-12-20', '## Outcome\n\nShot: docs/qa/menu.png'))).toBe('');
    expect(visualEvidenceProblem(mk('class: visual\nadded: 2026-12-20', '## Outcome\n\n.scratch/shots/a/b.png'))).toBe('');
    expect(visualEvidenceProblem(mk('class: visual\nadded: 2026-12-18', '## Outcome\n\nnone'))).toBe('');
    expect(visualEvidenceProblem(mk('class: process\nadded: 2026-12-20', '## Outcome\n\nnone'))).toBe('');
  });
});
