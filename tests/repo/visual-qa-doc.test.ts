import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const doc = read('docs/VISUAL-QA.md');

describe('docs/VISUAL-QA.md behaviour claims', () => {
  it('describes the CI schedule the workflow has', () => {
    const wf = read('.github/workflows/visual.yml');
    expect(wf).toContain("cron: '23 5 * * 1'");
    expect(wf).toContain('workflow_dispatch');
    expect(doc).toContain('weekly on Monday at 05:23 UTC');
    expect(doc).toContain('not on push');
  });

  it('says only capture wipes the output folders', () => {
    expect(read('tools/visual/run-modes.ts')).toContain("mode === 'capture'");
    expect(doc).toContain('Only `capture` wipes `test-results/visual/`');
    expect(doc).toContain('`test-results/visual-run/`');
  });

  it('lists the manifest fields the capture code writes', () => {
    const support = read('tests/visual/support.ts');
    for (const f of ['name', 'file', 'viewport', 'screen', 'note', 'bytes', 'sha256', 'deterministic']) {
      expect(support).toContain(`readonly ${f}:`);
      expect(doc).toContain(f);
    }
    expect(doc).toContain('`{ version: 1, entries }`');
  });

  it('lists the pacing stats fields the pacing spec writes', () => {
    const spec = read('tests/visual/pacing.spec.ts');
    for (const f of ['frames', 'avgFps', 'p50Ms', 'p95Ms', 'p99Ms', 'maxMs', 'longFramesOver50ms', 'droppedFrameRatio', 'simTicksAdvanced']) {
      expect(spec).toContain(f);
      expect(doc).toContain(f);
    }
    expect(doc).toContain('pacing.json` (`note`, `renderer`, `stats`)');
  });

  it('baseline regeneration runs visual:update', () => {
    expect(read('.github/workflows/visual.yml')).toContain('corepack pnpm visual:update');
    expect(doc).toContain('runs `pnpm visual:update`');
  });
});
