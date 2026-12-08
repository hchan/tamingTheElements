import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import detect from '../../tools/ci/detect.json';
import { DETECT_JOB, DETECT_TMPL, DISK_GUARD_TMPL, METRICS_TMPL, PC_GATE_TMPL, plannedJobs, render, templateFor, varsFor } from '../../tools/ci/nightly-install';

const tmpl = {
  nightly: readFileSync('tools/ci/launchd/dev.tte.nightly-e2e.plist.tmpl', 'utf8'),
  metrics: readFileSync(METRICS_TMPL, 'utf8'),
  pcGate: readFileSync(PC_GATE_TMPL, 'utf8'),
  disk: readFileSync(DISK_GUARD_TMPL, 'utf8'),
  detect: readFileSync(DETECT_TMPL, 'utf8'),
};
const jobs = plannedJobs([]);
const rendered = (label: string): string => {
  const job = jobs.find((j) => j.label === label);
  if (!job) throw new Error(`no planned job ${label}`);
  return render(templateFor(job, tmpl), varsFor(job, { repo: '/r', corepack: '/c', path: '/p', home: '/h', log: '/l' }));
};
const wrapsWith = (text: string, label: string): boolean =>
  text.includes(`<string>/r/tools/ci/launchd/tte-run.sh</string>\n    <string>--label</string>\n    <string>${label}</string>\n    <string>--timeout</string>`);
const intervals = detect.jobs as Record<string, number>;
const watched = Object.keys(intervals);

describe('launchd jobs write beats', () => {
  it.each(watched)('%s is installed and runs through tte-run.sh with its own label', (label) => {
    expect(wrapsWith(rendered(label), label)).toBe(true);
  });
  it.each(watched)('%s timeout is positive and below the detect interval', (label) => {
    const m = /<string>--timeout<\/string>\s*<string>(\d+)<\/string>/.exec(rendered(label));
    expect(Number(m?.[1])).toBeGreaterThan(0);
    expect(Number(m?.[1])).toBeLessThan(intervals[label] as number);
  });
  it('every interval job (no Hour key) is wrapped with its own label, so detect.json cannot list an unwrapped job and a new job cannot be added unwrapped', () => {
    const interval = jobs.filter((j) => j.hour === 0 && j.minute === 0 && j.weekday === undefined && j.label !== 'dev.tte.nightly-flake');
    expect(interval.map((j) => j.label)).toEqual(expect.arrayContaining(watched));
    for (const j of interval) {
      if (j === DETECT_JOB) expect(rendered(j.label)).toContain('tte-run.sh');
      else expect(wrapsWith(rendered(j.label), j.label)).toBe(true);
    }
  });
});
