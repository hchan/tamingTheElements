import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Pins interval constants that are defined twice (installer vs job) and the OPTIMISTIC-CI.md quotes. Read as text: the tool modules run work on import. */
const read = (f: string): string => readFileSync(f, 'utf8');

function num(src: string, name: string): number {
  const m = new RegExp(`^export const ${name} = (\\d+);`, 'm').exec(src);
  if (!m) throw new Error(`${name} not found`);
  return Number(m[1]);
}

function problems(install: string, detect: string, metrics: string, doc: string): string[] {
  const out: string[] = [];
  const intervalS = num(detect, 'INTERVAL_S');
  if (num(install, 'DETECT_INTERVAL_SEC') !== intervalS) out.push('DETECT_INTERVAL_SEC != INTERVAL_S');
  if (!/^export const ASLEEP_GAP_MS = 2 \* INTERVAL_S \* 1000;/m.test(detect)) out.push('ASLEEP_GAP_MS is not 2 * INTERVAL_S * 1000');
  if (num(install, 'METRICS_INTERVAL_SEC') !== num(metrics, 'SAMPLE_INTERVAL_SEC')) out.push('METRICS_INTERVAL_SEC != SAMPLE_INTERVAL_SEC');
  const gate = String(num(install, 'PC_GATE_INTERVAL_SEC'));
  const redmain = String(num(install, 'REDMAIN_INTERVAL_SEC'));
  if (!doc.includes(`\`dev.tte.pc-gate-tick\` (every ${gate} s)`)) out.push('doc line 6: pc-gate-tick interval');
  if (!doc.includes(`\`dev.tte.redmain-fix-tick\` (every ${redmain} s`)) out.push('doc line 6: redmain-fix-tick interval');
  if (!doc.includes(`\`PC_GATE_JOB\`, every ${gate} s`)) out.push('doc known gaps: PC_GATE_JOB interval');
  if (!doc.includes(`\`tools/ci/nightly-install.ts\`, every ${redmain} s`)) out.push('doc known gaps: REDMAIN_JOB interval');
  if (!doc.includes(`older than 2x its ${String(intervalS)} s interval`)) out.push('doc detect row: 2x its interval');
  return out;
}

const files = {
  install: read('tools/ci/nightly-install.ts'),
  detect: read('tools/ci/detect-tick.ts'),
  metrics: read('tools/ci/always5-metrics.ts'),
  doc: read('docs/OPTIMISTIC-CI.md'),
};

describe('launchd interval constants and doc quotes', () => {
  it('agree on main', () => {
    expect(problems(files.install, files.detect, files.metrics, files.doc)).toEqual([]);
  });
  it('fails when one side of a pair changes alone', () => {
    const bad = files.install.replace(/(export const DETECT_INTERVAL_SEC = )\d+/, '$1301');
    expect(problems(bad, files.detect, files.metrics, files.doc)).toContain('DETECT_INTERVAL_SEC != INTERVAL_S');
    const badDoc = files.doc.replace('every 600 s', 'every 601 s');
    expect(problems(files.install, files.detect, files.metrics, badDoc).length).toBeGreaterThan(0);
    const badMetrics = files.metrics.replace(/(SAMPLE_INTERVAL_SEC = )\d+/, '$1299');
    expect(problems(files.install, files.detect, badMetrics, files.doc)).toContain('METRICS_INTERVAL_SEC != SAMPLE_INTERVAL_SEC');
  });
});
