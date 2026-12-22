import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// Concrete claims in docs/SECURITY-GATES.md, docs/VISUAL-QA.md, docs/PERFORMANCE.md and docs/TESTING.md against code constants.
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
const NOT_SCRIPTS = new Set(['exec', 'install', 'audit', 'test', 'e2e', 'in', 'e']);
const RUNTIME_FLAGS = new Set(['.claude/flake-nightly.on', '.claude/push-deadline.off']);

describe('pnpm scripts and repo paths named in the four docs exist', () => {
  for (const doc of ['TESTING', 'SECURITY-GATES', 'VISUAL-QA', 'PERFORMANCE']) {
    const text = read(`docs/${doc}.md`);
    it(`${doc}.md: every pnpm script is in package.json`, () => {
      const named = new Set([...text.matchAll(/pnpm (?:run )?([a-z][\w:-]*)/g)].map((m) => m[1] ?? ''));
      for (const s of named) if (!NOT_SCRIPTS.has(s)) expect(scripts, s).toHaveProperty([s]);
    });
    it(`${doc}.md: every backticked tools/tests/src/docs/.github path exists`, () => {
      const paths = new Set([...text.matchAll(/`((?:tools|tests|src|docs|\.github|\.claude)\/[\w./@*<>-]+)`/g)].map((m) => m[1] ?? ''));
      for (const p of paths) {
        if (/[*<>]/.test(p) || RUNTIME_FLAGS.has(p) || p.endsWith('__baselines__/linux/')) continue;
        expect(existsSync(resolve(root, p)), p).toBe(true);
      }
    });
  }
});

describe('SECURITY-GATES.md', () => {
  const doc = read('docs/SECURITY-GATES.md');
  it('coverage floors equal vitest.config.ts coverage.thresholds', () => {
    const cfg = read('vitest.config.ts');
    for (const scope of ['src/core', 'src/ui', 'src/game']) {
      const c = new RegExp(`'${scope}/\\*\\*': \\{ lines: (\\d+), functions: (\\d+), branches: (\\d+), statements: (\\d+) \\}`).exec(cfg);
      expect(c, scope).not.toBeNull();
      const [, l = '', f = '', b = '', s = ''] = c ?? [];
      expect(doc).toContain(`\`${scope}/**\`: lines ${l}, functions ${f}, branches ${b}, statements ${s} (`);
    }
  });
  it('gitleaks version and the non-blocking OSV job match the workflows', () => {
    const v = /GITLEAKS_VERSION: ([\d.]+)/.exec(read('.github/workflows/secrets.yml'))?.[1];
    expect(doc).toContain(`gitleaks ${v ?? 'missing'}`);
    expect(read('.github/workflows/osv.yml')).toContain('continue-on-error: true');
    expect(doc).toContain('`continue-on-error`');
  });
  it('artifact names, coverage script and SBOM script match', () => {
    expect(read('.github/workflows/ci.yml')).toContain('name: coverage-report');
    expect(doc).toContain('`coverage-report`');
    expect(read('.github/workflows/sbom.yml')).toContain('name: sbom-cyclonedx');
    expect(doc).toContain('`sbom-cyclonedx`');
    expect(scripts['test:coverage']).toContain('--coverage');
    expect(scripts.sbom).toContain('sbom.sh');
  });
});

describe('VISUAL-QA.md', () => {
  const doc = read('docs/VISUAL-QA.md');
  it('regression tolerance equals playwright.visual.config.ts', () => {
    const cfg = read('playwright.visual.config.ts');
    expect(cfg).toContain('maxDiffPixelRatio: 0.005');
    expect(cfg).toContain('threshold: 0.2');
    expect(doc).toContain('`maxDiffPixelRatio: 0.005`, `threshold: 0.2`');
  });
  it('the weekly cron (Monday 05:23 UTC) matches visual.yml', () => {
    expect(read('.github/workflows/visual.yml')).toContain("cron: '23 5 * * 1'");
    expect(doc).toContain('Monday at 05:23 UTC');
  });
  it('the pacing gate numbers match tests/visual/pacing.spec.ts', () => {
    const spec = read('tests/visual/pacing.spec.ts');
    expect(spec).toContain('expect(shown).toBeGreaterThan(30)');
    expect(spec).toContain('expect(stats.p50Ms).toBeLessThan(250)');
    expect(spec).toContain('expect(stats.simTicksAdvanced).toBeGreaterThan(200)');
    expect(doc).toContain('more than 30 frames in 10 s, median\nframe under 250 ms, sim advanced more than 200 ticks');
  });
  it('every visual:* script it lists exists and ci:local --visual runs capture, pacing, regress', () => {
    for (const s of ['capture', 'pacing', 'regress', 'update', 'abilities', 'stills']) {
      expect(scripts[`visual:${s}`], s).toContain(`tools/visual/run.ts ${s}`);
      expect(doc).toContain(`pnpm visual:${s}`);
    }
    expect(read('tools/ci/local-ci.ts')).toContain("['visual:capture', 'visual:pacing', 'visual:regress']");
  });
});

describe('PERFORMANCE.md', () => {
  const doc = read('docs/PERFORMANCE.md');
  it('the intro count equals the gate table rows', () => {
    const rows = doc.split('\n').filter((l) => /^\| (?!Gate|---)/.test(l)).length;
    const words = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    expect(doc).toContain(`${words[rows - 1] ?? '?'} checks keep the game fast`);
  });
  it('sim bounds equal tests/repo/sim-perf.test.ts', () => {
    const t = read('tests/repo/sim-perf.test.ts');
    expect(t).toContain('const MEDIAN_TICK_MS_BOUND = 0.5');
    expect(t).toContain('const THOUSAND_TICKS_MS_BOUND = 2000');
    expect(t).toContain('toBeLessThan(4)');
    expect(t).toContain('toBeLessThan(1_000_000)');
    expect(doc).toContain('median tick under 0.5 ms; 1000 ticks under 2 s');
    expect(doc).toContain('20000 ticks');
    expect(doc).toContain('less than 4 MB of retained heap growth and under 1 MB');
  });
  it('frame and load bounds equal tests/e2e/perf.spec.ts', () => {
    const t = read('tests/e2e/perf.spec.ts');
    expect(t).toContain('toBeLessThan(250)');
    expect(t).toContain('toBeLessThan(3_500_000)');
    expect(t).toContain('toBeLessThan(10_000)');
    expect(t).toContain('FRAME_PROBE(120, 8000)');
    expect(doc).toContain('average frame under 250 ms');
    expect(doc).toContain('under 3.5 MB transferred');
    expect(doc).toContain('interactive under 10 s');
  });
  it('lazy chunks and the view chunks it names are the ones size-check.ts and vite.config.ts define', () => {
    expect(read('tools/ci/size-check.ts')).toContain("const LAZY_CHUNKS = ['phaser', 'sim'] as const");
    const vite = read('vite.config.ts');
    for (const c of ['phaser', 'core', 'sim', 'defence-view', 'weather-view', 'terrain-view', 'pose-layer', 'clash-view', 'tag-view']) {
      expect(vite, c).toContain(`name: '${c}'`);
    }
    expect(doc).toContain('`defence-view`, `weather-view`, `terrain-view`, `pose-layer`, `clash-view` and `tag-view`');
  });
});

describe('TESTING.md', () => {
  const doc = read('docs/TESTING.md');
  it('Playwright defaults to 1 worker (TTE_E2E_WORKERS overrides) and the Vitest projects it names exist', () => {
    expect(read('playwright.config.ts')).toContain("process.env['TTE_E2E_WORKERS'] ?? 1");
    const cfg = read('vitest.config.ts');
    for (const p of ['core', 'dom', 'legacy', 'oracle', 'repo', 'browser']) expect(cfg, p).toContain(`name: '${p}'`);
  });
  it('the dom project it tells you to run is the one `pnpm test:dom` or the full gate names', () => {
    expect(doc).toContain('--project dom');
  });
});
