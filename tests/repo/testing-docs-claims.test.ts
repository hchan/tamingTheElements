import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Pins factual claims in TESTING.md, BRANCHING.md, DEPLOYMENT.md and SECURITY-GATES.md to the repo.
const root = process.cwd();
const read = (p: string): string => readFileSync(join(root, p), 'utf8');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
const DOCS = ['TESTING', 'BRANCHING', 'DEPLOYMENT', 'SECURITY-GATES'] as const;
// Not package scripts: pnpm builtins and `pnpm exec` tools.
const NOT_SCRIPTS = new Set(['tsx', 'vitest', 'playwright', 'in', 'install', 'audit']);

describe('docs claims: TESTING, BRANCHING, DEPLOYMENT, SECURITY-GATES', () => {
  it.each(DOCS)('%s.md: every `pnpm <name>` is a package.json script', (d) => {
    const names = new Set<string>();
    for (const m of read(`docs/${d}.md`).matchAll(/pnpm (?:exec )?(?:run )?([a-z][a-z0-9:-]*)/g)) names.add(m[1] ?? '');
    const missing = [...names].filter((n) => !(n in scripts) && !NOT_SCRIPTS.has(n));
    expect(missing).toEqual([]);
  });

  it.each(DOCS)('%s.md: backticked repo paths exist', (d) => {
    const ignored = new Set(['docs/branching', '.claude/flake-nightly.on', '.claude/push-deadline.off']);
    const re = /`((?:src|tools|tests|docs|\.github|\.claude)\/[A-Za-z0-9_./-]+)`/g;
    const missing: string[] = [];
    for (const m of read(`docs/${d}.md`).matchAll(re)) {
      const p = (m[1] ?? '').replace(/\/$/, '');
      if (!ignored.has(p) && !existsSync(join(root, p))) missing.push(p);
    }
    expect(missing).toEqual([]);
  });

  it('SECURITY-GATES.md names real workflows and artifacts', () => {
    const doc = read('docs/SECURITY-GATES.md');
    for (const wf of ['codeql.yml', 'secrets.yml', 'osv.yml', 'sbom.yml', 'ci.yml']) {
      expect(doc).toContain(wf);
      expect(existsSync(join(root, '.github/workflows', wf))).toBe(true);
    }
    expect(read('.github/workflows/ci.yml')).toContain('name: coverage-report');
    expect(read('.github/workflows/sbom.yml')).toContain('name: sbom-cyclonedx');
    expect(read('.github/workflows/secrets.yml')).toContain('GITLEAKS_VERSION: 8.30.1');
    expect(doc).toContain('gitleaks 8.30.1');
  });

  it('security workflows run weekly plus manual only, as the table says', () => {
    for (const wf of ['codeql.yml', 'secrets.yml', 'osv.yml']) {
      const y = read(`.github/workflows/${wf}`);
      expect(y).toMatch(/schedule:\n\s+- cron: '[^']+ \* \* 1'/);
      expect(y).toContain('workflow_dispatch:');
      expect(y).not.toMatch(/^\s+(push|pull_request):/m);
    }
    expect(read('.github/workflows/osv.yml')).toContain('continue-on-error: true');
  });

  it('coverage floors in SECURITY-GATES.md match vitest.config.ts', () => {
    const cfg = read('vitest.config.ts');
    const doc = read('docs/SECURITY-GATES.md');
    const floors: Record<string, string> = {
      'src/core': 'lines 92, functions 91, branches 69, statements 91',
      'src/ui': 'lines 91, functions 85, branches 75, statements 90',
      'src/game': 'lines 66, functions 66, branches 61, statements 65',
    };
    for (const [scope, text] of Object.entries(floors)) {
      expect(doc).toContain(text);
      const n = [...text.matchAll(/\d+/g)].map((x) => x[0]) as [string, string, string, string];
      expect(cfg).toContain(`'${scope}/**': { lines: ${n[0]}, functions: ${n[1]}, branches: ${n[2]}, statements: ${n[3]} }`);
    }
  });

  it('DEPLOYMENT.md: Pages workflow cron, jobs and Pages base match ci.yml', () => {
    const ci = read('.github/workflows/ci.yml');
    const doc = read('docs/DEPLOYMENT.md');
    expect(doc).toContain('cron `0 14 * * *`');
    expect(ci).toContain("cron: '0 14 * * *'");
    for (const job of ['check', 'coverage', 'browser', 'pages-build', 'deploy']) expect(ci).toMatch(new RegExp(`^  ${job}:$`, 'm'));
    expect(ci).not.toMatch(/^\s+(push|pull_request):/m);
    expect(doc).toContain('`/tamingTheElements/`');
  });

  it('DEPLOYMENT.md: ci:local steps', () => {
    const local = read('tools/ci/local-ci.ts');
    expect(local).toContain("['lint', 'typecheck', 'depcruise', 'test', 'test:dom', 'test:legacy', 'build', 'size:check']");
    expect(local).toContain("['e2e', 'e2e:pages']");
    expect(read('docs/DEPLOYMENT.md')).toContain('the eight node-only steps');
  });

  it('TESTING.md: PC e2e exit codes match the router', () => {
    const doc = read('docs/TESTING.md');
    expect(doc).toContain('92 bundle verify, 93 lost/reboot, 94 unreachable, 95 lock busy, 96 frames stall');
    expect(read('tools/ci/e2e-route.ts')).toContain('92 bundle, 93 job lost,');
    expect(read('tools/ci/e2e-route.ts')).toContain('94 PC unreachable, 95 PC busy, 96 frames');
  });

  it('TESTING.md: vitest project names exist in vitest.config.ts', () => {
    const cfg = read('vitest.config.ts');
    const doc = read('docs/TESTING.md');
    for (const m of doc.matchAll(/--project ([a-z]+)/g)) expect(cfg).toContain(`name: '${m[1] ?? ''}'`);
  });

  it('BRANCHING.md: names the gates and merge subject the repo uses', () => {
    const doc = read('docs/BRANCHING.md');
    expect(doc).toContain('Merge <what it does> (<WP id>)');
    expect(doc).toContain('git merge --no-ff');
    for (const s of ['gate:fast', 'lint', 'typecheck', 'test', 'build', 'e2e']) expect(scripts[s]).toBeDefined();
    expect(existsSync(join(root, 'tools/ci/push-slot.ts'))).toBe(true);
    expect(existsSync(join(root, 'tools/ci/long-gate-verdict.ts'))).toBe(true);
  });
});
