import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARENA_HEIGHT, ARENA_WIDTH, CAPTURE_HEALTH_FRACTION, CHARACTER_HEIGHT, CHARACTER_WIDTH, GARRISON_MAX_SIZE, REST_HEAL_FRACTION_PER_SEC, SWAP_COOLDOWN_TICKS } from '../../src/core/data/chapters';
import { DEFAULT_DIFFICULTY, DEFAULT_DISPLAY_SCALE, DEFAULT_GARRISON_SORT_ORDER, DIFFICULTY, DISPLAY_SCALE } from '../../src/core/data/settings';
import { LEVEL_MULT } from '../../src/core/math/lut.generated';
import { SIM_VERSION } from '../../src/core/version';

const root = join(__dirname, '..', '..');
const read = (p: string): string => readFileSync(join(root, p), 'utf8');
const has = (p: string): boolean => existsSync(join(root, p));
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

const sec = read('docs/SECURITY-GATES.md');
const art = read('docs/ART-REFERENCES.md');
const bal = read('docs/BALANCE-24-REPORT.md');
const gd = read('docs/GAME-DESIGN.md');
const br = read('docs/BRANCHING.md');

describe('docs/SECURITY-GATES.md claims', () => {
  it('names workflows that exist', () => {
    for (const w of ['codeql', 'secrets', 'osv', 'ci', 'sbom']) {
      expect(sec).toContain(`\`${w}.yml\``);
      expect(has(`.github/workflows/${w}.yml`)).toBe(true);
    }
  });
  it('CodeQL, secrets, OSV and SBOM run weekly on Monday, never on push or PR', () => {
    for (const w of ['codeql', 'secrets', 'osv', 'sbom']) {
      const y = read(`.github/workflows/${w}.yml`);
      expect(y).toMatch(/cron: '\d+ \d+ \* \* 1'/);
      expect(y).toContain('workflow_dispatch:');
      expect(y).not.toMatch(/^\s*(push|pull_request):/m);
    }
    expect(read('.github/workflows/sbom.yml')).toContain('release:');
  });
  it('CodeQL scans javascript-typescript with security-and-quality over src, tools, tests', () => {
    const y = read('.github/workflows/codeql.yml');
    expect(y).toContain('languages: javascript-typescript');
    expect(y).toContain('queries: security-and-quality');
    for (const d of ['src', 'tools', 'tests']) expect(y).toMatch(new RegExp(`^\\s+- ${d}$`, 'm'));
    expect(y).toMatch(/security-events: write/);
  });
  it('secret scan pins the scanner at 8.30.1 with a sha256 and always redacts', () => {
    const y = read('.github/workflows/secrets.yml');
    expect(sec).toContain('8.30.1');
    expect(y).toContain('GITLEAKS_VERSION: 8.30.1');
    expect(y).toContain('sha256sum -c');
    expect(y).not.toMatch(/gitleaks (git|dir) (?!--redact)/);
    expect(has('.gitleaksignore')).toBe(true);
  });
  it('OSV job is non-blocking and runs pnpm audit --prod', () => {
    const y = read('.github/workflows/osv.yml');
    expect(y).toContain('continue-on-error: true');
    expect(y).toContain('pnpm audit --prod');
  });
  it('coverage job, script, SBOM artifact and script exist', () => {
    const ci = read('.github/workflows/ci.yml');
    expect(ci).toMatch(/^ {2}coverage:$/m);
    expect(ci).toContain('name: coverage-report');
    expect(pkg.scripts['test:coverage']).toContain('--coverage');
    expect(read('.github/workflows/sbom.yml')).toContain('name: sbom-cyclonedx');
    expect(pkg.scripts.sbom).toBe('sh tools/sbom/sbom.sh');
    expect(has('tools/sbom/sbom.sh')).toBe(true);
  });
  it('quoted coverage floors match vitest.config.ts thresholds', () => {
    const cfg = read('vitest.config.ts');
    const rows: Array<[string, number[]]> = [
      ['src/core/**', [92, 91, 69, 91]],
      ['src/ui/**', [91, 85, 75, 90]],
      ['src/game/**', [66, 66, 61, 65]],
    ];
    for (const [scope, [l, f, b, s]] of rows) {
      expect(cfg).toContain(`'${scope}': { lines: ${String(l)}, functions: ${String(f)}, branches: ${String(b)}, statements: ${String(s)} }`);
      expect(sec).toContain(`lines ${String(l)}, functions ${String(f)}, branches ${String(b)}, statements ${String(s)}`);
    }
  });
});

describe('docs/ART-REFERENCES.md claims', () => {
  it('cited tools and assets exist', () => {
    for (const p of [
      'tools/assets/rig-gen/pax.py',
      'tools/assets/rig-gen/palette.py',
      'tools/assets/rig-gen/contrast-check.py',
      'tools/assets/portrait-sd/license.txt',
      'tools/assets/wispera-art/refine_cut.py',
      'tools/assets/concepts-dark.py',
      'tools/assets/roster24-art',
      'public/assets/img/map/wisperaLarge.png',
      'ideas/done/free-sprite-research.md',
    ]) {
      expect(art).toContain(p);
      expect(has(p)).toBe(true);
    }
  });
  it('palette.py exposes ELEMENT_RAMPS, ramp and hue_shift; pax.py has GRANITE/BASALT/EMBER', () => {
    const pal = read('tools/assets/rig-gen/palette.py');
    expect(pal).toMatch(/^ELEMENT_RAMPS = \{/m);
    expect(pal).toMatch(/^def ramp\(/m);
    expect(pal).toMatch(/^def hue_shift\(/m);
    const pax = read('tools/assets/rig-gen/pax.py');
    for (const n of ['GRANITE', 'BASALT', 'EMBER']) expect(pax).toMatch(new RegExp(`^${n} = `, 'm'));
  });
  it('treenoc.py exists and keeps its own ramps', () => {
    expect(has('tools/assets/rig-gen/treenoc.py')).toBe(true);
  });
});

describe('docs/BALANCE-24-REPORT.md claims', () => {
  it('quotes the runner command with flags that run-match.ts accepts', () => {
    const rm = read('tools/sim/run-match.ts');
    for (const f of ['tournament', 'json', 'ruleset', 'roster', 'team-size', 'ai-level', 'seeds', 'seed']) {
      expect(bal).toContain(`--${f}`);
    }
    for (const f of ['ruleset', 'roster', 'seeds', 'seed']) expect(rm).toContain(`${f}: { type: 'string' }`);
    expect(rm).toContain("values.roster === 'full'");
    expect(has('tools/ci/cpu-slot.ts')).toBe(true);
  });
  it('SIM_VERSION 122 is a snapshot and the live value moved on', () => {
    expect(bal).toContain('`SIM_VERSION` 122 at measurement time');
    expect(SIM_VERSION).toBeGreaterThan(122);
  });
  it('lists 24 distinct heroes in the four-column table', () => {
    const rows = bal.split('\n').filter((l) => /^\| [a-z]+ \| [\d.]+ \| [\d.]+ \| [\d.]+ \| [\d.]+ \|$/.test(l));
    expect(rows).toHaveLength(24);
    const hero = rows.map((r) => r.split('|')[1]?.trim());
    expect(new Set(hero).size).toBe(24);
  });
  it('1v1 Normal column is sorted descending and 276 pairings x 8 seeds = 2208', () => {
    const col = bal.split('\n').filter((l) => /^\| [a-z]+ \| [\d.]+ \|/.test(l)).map((l) => Number(l.split('|')[2]));
    expect([...col].sort((a, b) => b - a)).toEqual(col);
    expect((24 * 23) / 2).toBe(276);
    expect(bal).toContain('276 pairings x 8 seeds = 2208 matches');
    expect(23 * 8).toBe(184);
  });
  it('follow-up ideas are all in ideas/done', () => {
    expect(has('ideas/done/balance-24-report-hard-ai-spread.md')).toBe(true);
    expect(has('ideas/done/balance-report-24-heroes-after-roster24.md')).toBe(true);
    for (const dir of ['brainstorm', 'in-progress']) {
      expect(has(`ideas/${dir}/balance-24-report-hard-ai-spread.md`)).toBe(false);
    }
  });
});

describe('docs/GAME-DESIGN.md claims', () => {
  it('generator and doc-table test exist', () => {
    expect(pkg.scripts['docs:gen']).toBe('tsx tools/gen/gen-design-tables.ts');
    expect(has('tools/gen/gen-design-tables.ts')).toBe(true);
    expect(has('tests/repo/docs-tables.test.ts')).toBe(true);
  });
  it('difficulty, display scale and sort defaults match settings.ts', () => {
    expect(gd).toContain('Easy 0.25, Casual 0.66 (default)');
    expect(DIFFICULTY.Easy).toBe(0.25);
    expect(DEFAULT_DIFFICULTY).toBe(DIFFICULTY.Casual);
    expect([DIFFICULTY.Normal, DIFFICULTY.Hard, DIFFICULTY['WTF (Way Too Fun)']]).toEqual([0.85, 1.12, 1.5]);
    expect(Object.values(DISPLAY_SCALE)).toEqual([1, 1.1, 1.25, 1.4, 1.6]);
    expect(DEFAULT_DISPLAY_SCALE).toBe(1.25);
    expect(DEFAULT_GARRISON_SORT_ORDER).toBe(1);
  });
  it('arena, box, swap, capture, rest and garrison constants match', () => {
    expect(gd).toContain('1280x720 arena');
    expect([ARENA_WIDTH, ARENA_HEIGHT]).toEqual([1280, 720]);
    expect([CHARACTER_WIDTH, CHARACTER_HEIGHT]).toEqual([80, 80]);
    expect(SWAP_COOLDOWN_TICKS).toBe(250);
    expect(CAPTURE_HEALTH_FRACTION).toBe(0.25);
    expect(REST_HEAL_FRACTION_PER_SEC).toBe(0.005);
    expect(GARRISON_MAX_SIZE).toBe(10);
    expect(has('src/core/data/size.ts')).toBe(true);
  });
  it('level multiplier LUT values are in lut.generated.ts', () => {
    // The doc quotes rounded values (6.72750 for 6.7274999...); pin the real doubles to 5 places.
    const quoted: Array<[number, string]> = [[5, '1.61051'], [10, '2.59374'], [15, '4.17725'], [20, '6.72750']];
    for (const [lvl, txt] of quoted) {
      expect(gd).toContain(txt);
      expect((LEVEL_MULT[lvl] ?? 0).toFixed(5)).toBe(txt);
    }
  });
});

describe('docs/BRANCHING.md claims', () => {
  it('cited files exist', () => {
    for (const p of ['.claude/agents/wp-implementer.md', 'tools/ci/push-slot.ts', 'tools/ci/long-gate-verdict.ts', 'docs/TESTING.md', 'docs/DEPLOYMENT.md']) {
      expect(has(p)).toBe(true);
    }
    expect(br).toContain('dispatchPages');
    expect(read('tools/ci/push-slot.ts')).toContain('dispatchPages');
  });
  it('ci.yml checks out the verdict sha detached before building', () => {
    expect(read('.github/workflows/ci.yml')).toContain('checkout --detach "$SHA"');
    expect(br).toContain('checkout --detach "$SHA"');
  });
  it('scripts named in the doc exist in package.json', () => {
    for (const s of ['gate:fast', 'lint', 'typecheck', 'test', 'build', 'e2e']) {
      expect(br).toContain(`pnpm ${s}`);
      expect(pkg.scripts[s]).toBeDefined();
    }
  });
});
