import { describe, expect, it } from 'vitest';
import { ENGINES, browserStep, planSteps } from '../../tools/ci/local-ci';

const FORBIDDEN = ['TTE_ALLOW_MAC_E2E', 'TTE_E2E_LOCAL', '--local', 'e2e:local'];

describe('browserStep (tools/ci/local-ci.ts)', () => {
  it.each([...ENGINES, 'someengine'])('builds the test:browser step for %s', (engine) => {
    const step = browserStep(engine);
    expect(step.name).toBe(`test:browser (${engine})`);
    expect(step.args).toEqual(['test:browser', `--browser.name=${engine}`]);
  });

  it('runs the test:browser script and nothing else', () => {
    for (const engine of ENGINES) {
      const step = browserStep(engine);
      expect(step.args[0]).toBe('test:browser');
      expect(step.args).toHaveLength(2);
    }
  });

  it('never forces the Mac: no Mac-forcing flag, env or script in the step', () => {
    for (const engine of ENGINES) {
      const step = browserStep(engine);
      const text = JSON.stringify(step);
      for (const bad of FORBIDDEN) expect(text).not.toContain(bad);
      expect(Object.keys(step).sort()).toEqual(['args', 'name']);
    }
  });

  it('planSteps adds browserStep only for launchable engines', () => {
    const { run, skipped } = planSteps({ fast: false }, new Set(['chromium']));
    expect(run).toContainEqual(browserStep('chromium'));
    expect(run).not.toContainEqual(browserStep('firefox'));
    expect(skipped.map((s) => s.name)).toEqual(['test:browser (firefox)', 'test:browser (webkit)']);
  });
});
