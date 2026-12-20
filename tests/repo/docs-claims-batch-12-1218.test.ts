import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { METER_BAR, METER_BARS, METER_MAX, STUN_IMMUNE_TICKS, COMBO_STUN_CAP_TICKS, SUPER_COST } from '../../src/core/data/arcade';
import { DELAYED_HYPER_COST, DELAYED_HYPER_ENABLED } from '../../src/core/data/arcade-delayed-hyper';
import { MINIONS_ENABLED } from '../../src/core/data/arcade-minions';
import { GEMS_ON } from '../../src/core/data/gems';
import { GRAVE_TUSKS_ENABLED, TRAP_ARM_TICKS, TUSK_COOLDOWN_TICKS, TUSK_DAMAGE, TUSK_LIFE_TICKS, TUSK_STUN_TICKS, TUSK_TEAM_MAX, TrapKind } from '../../src/core/data/arcade-traps';
import { ARCADE_E } from '../../src/core/sim/state';

const read = (p: string): string => readFileSync(p, 'utf8');
const lines = (p: string): number => read(p).split('\n').length - 1;
const scripts = (): Record<string, string> => (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

/** Repo file paths (src/, tests/, tools/, docs/, .claude/) with a file extension cited in a document. */
function citedPaths(doc: string): string[] {
  const out = new Set<string>();
  for (const m of doc.matchAll(/(?<![\w./-])((?:src|tests|tools|docs|\.claude)\/[A-Za-z0-9_./-]+\.(?:ts|md|json|py|sh|css))/g)) {
    out.add(m[1] ?? '');
  }
  return [...out];
}

/** Files the design docs describe as new (planned slices); allowed to be missing until built. */
const PLANNED = new Set([
  'src/core/sim/systems/arcade/trap-swarm.ts',
  'src/core/data/arcade-slots.ts',
  'src/core/agents/scripted-ai/arcade-hyper-chain.ts',
]);
const DESIGN = ['stun-meter', 'archon-board', 'action-bar-hero-kits', 'action-bar-kits', 'delayed-hyper', 'element-gems', 'signature-traps'];
const AGENTS = [
  'a11y-ux-reviewer', 'art-director', 'asset-pipeline-reviewer', 'code-reviewer', 'determinism-reviewer', 'docs-reviewer',
  'gameplay-balance-analyst', 'netcode-reviewer', 'parity-verifier', 'perf-budget-reviewer', 'repo-score', 'small-planner',
  'test-reviewer',
];
const TOOL_READMES = [
  'tools/assets/hero-sd/README.md', 'tools/assets/status-ring/README.md', 'tools/assets/icon-gen/README.md',
  'tools/assets/cutin-comp/README.md', 'tools/audio-gen/README.md', 'tools/rig-assist/README.md',
];

describe('.claude/agents claims', () => {
  it('front matter name matches the file and cited repo paths exist', () => {
    for (const name of AGENTS) {
      const doc = read(`.claude/agents/${name}.md`);
      expect(doc, name).toMatch(new RegExp(`^---\\nname: ${name}\\n`));
      expect(doc, name).toMatch(/\ntools: [A-Za-z, ]+\n/);
      expect(citedPaths(doc).filter((p) => !existsSync(p)), name).toEqual([]);
    }
  });

  it('determinism-reviewer cites DETERMINISM.md and repo-score cites the lint test, both present', () => {
    expect(read('.claude/agents/determinism-reviewer.md')).toContain('docs/DETERMINISM.md');
    expect(read('.claude/agents/repo-score.md')).toContain('tests/lint/core-bans.test.ts');
    expect(existsSync('docs/DETERMINISM.md')).toBe(true);
    expect(existsSync('tests/lint/core-bans.test.ts')).toBe(true);
  });

  it('commands the agents quote point at test files that exist', () => {
    const all = AGENTS.map((a) => read(`.claude/agents/${a}.md`)).join('\n');
    for (const m of all.matchAll(/vitest run --project (\w+) ([^\s<`]+)`/g)) {
      expect(existsSync(m[2] ?? ''), m[2]).toBe(true);
    }
  });
});

describe('docs/design claims', () => {
  it('cited repo paths and relative links resolve in every design doc', () => {
    for (const name of DESIGN) {
      const doc = read(`docs/design/${name}.md`);
      expect(citedPaths(doc).filter((p) => !existsSync(p) && !PLANNED.has(p)), name).toEqual([]);
      for (const m of doc.matchAll(/\]\((\.\.?\/[^)#\s]+)/g)) {
        expect(existsSync(`docs/design/${String(m[1])}`), name).toBe(true);
      }
    }
  });

  it('stun-meter: ARCADE_E is already 30 as the brief says it will be bumped to', () => {
    expect(read('docs/design/stun-meter.md')).toContain('bump `ARCADE_E` from 27 to 30');
    expect(ARCADE_E).toBe(30);
  });

  it('stun-meter: cited existing constants have the documented values', () => {
    expect(STUN_IMMUNE_TICKS).toBe(30);
    expect(COMBO_STUN_CAP_TICKS).toBe(60);
    expect(read('docs/design/stun-meter.md')).toContain('`STUN_IMMUNE_TICKS`, 30 ticks');
  });

  it('stun-meter: the view-model it names exists and the sim constants are still unbuilt', () => {
    expect(read('src/game/app/stun-bar-model.ts')).toContain('StunMeterReading');
    expect(read('src/core/data/arcade.ts')).not.toContain('STUN_METER_MAX');
  });

  it('delayed-hyper: meter constants match the doc', () => {
    expect(METER_BAR).toBe(1000);
    expect(METER_BARS).toBe(3);
    expect(METER_MAX).toBe(3000);
    expect(SUPER_COST).toBe(METER_BAR);
    expect(read('docs/design/delayed-hyper.md')).toContain('METER_BAR = 1000, METER_BARS = 3, METER_MAX = 3000');
  });

  it('delayed-hyper: dark flag is off; the data file has a flat cost (doc still says 1/2/3 bars)', () => {
    expect(DELAYED_HYPER_ENABLED).toBe(false);
    expect(read('docs/design/delayed-hyper.md')).toContain('`DELAYED_HYPER_ENABLED = false`');
    expect(DELAYED_HYPER_COST).toBe(SUPER_COST);
  });

  it('delayed-hyper: quoted line counts (doc says super.ts 290, swap.ts 243 lines; real values 313 and 245 pinned)', () => {
    const doc = read('docs/design/delayed-hyper.md');
    expect(doc).toContain('meter.ts (96 lines)');
    expect(doc).toContain('super.ts (290 lines)');
    expect(lines('src/core/sim/systems/arcade/meter.ts')).toBe(96);
    expect(lines('src/core/sim/systems/arcade/super.ts')).toBe(313);
    expect(doc).toContain('swap.ts, 243 lines');
    expect(lines('src/core/sim/systems/swap.ts')).toBe(245);
  });

  it('signature-traps: Grave Tusks numbers match the data', () => {
    expect(GRAVE_TUSKS_ENABLED).toBe(true);
    expect([TUSK_DAMAGE, TUSK_LIFE_TICKS, TUSK_COOLDOWN_TICKS, TUSK_TEAM_MAX, TUSK_STUN_TICKS]).toEqual([20, 160, 700, 1, 70]);
    expect(TUSK_STUN_TICKS).toBeGreaterThan(COMBO_STUN_CAP_TICKS);
    expect(TRAP_ARM_TICKS).toBe(30);
    expect(read('docs/design/signature-traps.md')).toContain(
      'does 20 damage, lives 160 ticks, cooldown 700, cap 1; the 70 tick stun is clamped to the 60 tick',
    );
  });

  it('signature-traps: minion kind is 6 and minions stay dark', () => {
    expect(TrapKind.minion).toBe(6);
    expect(MINIONS_ENABLED).toBe(false);
    expect(read('docs/design/signature-traps.md')).toContain('`MINIONS_ENABLED = false`');
  });

  it('element-gems: GEMS_ON is true as the status line says', () => {
    expect(GEMS_ON).toBe(true);
    expect(read('docs/design/element-gems.md')).toContain('`GEMS_ON = true` in `src/core/data/gems.ts`');
  });

  it('dark-flags: every ledger link to an idea file resolves', () => {
    const doc = read('docs/design/dark-flags.md');
    const links = [...doc.matchAll(/\]\((\.\.\/\.\.\/ideas\/[^)#\s]+)/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThan(10);
    for (const l of links) expect(existsSync(`docs/design/${String(l)}`), String(l)).toBe(true);
  });
});

describe('tools README claims', () => {
  it('cited repo paths exist in the tool READMEs', () => {
    for (const p of TOOL_READMES) {
      expect(citedPaths(read(p)).filter((c) => !existsSync(c)), p).toEqual([]);
    }
  });

  it('hero-sd and status-ring: named scripts and wiring files exist', () => {
    for (const f of ['blockin.py', 'paint.py', 'cut.py', 'metrics.py', 'gaps.py', 'run-night.sh', 'smoke.sh', 'models.lock.json', 'requirements.txt']) {
      expect(existsSync(`tools/assets/hero-sd/${f}`), f).toBe(true);
    }
    for (const f of ['key-rings.py', 'integrate.py', 'ring-proc.py', 'ring-ctl.py', 'ring-sheet.py']) {
      expect(existsSync(`tools/assets/status-ring/${f}`), f).toBe(true);
    }
    expect(existsSync('src/game/fx/status-ring-art.ts')).toBe(true);
  });
});

describe('SECURITY.md and legacy ARCHIVE claims', () => {
  it('SECURITY.md names gitleaks files that exist and its doc links resolve', () => {
    const doc = read('SECURITY.md');
    expect(doc).toContain('.gitleaksignore');
    expect(existsSync('.gitleaksignore')).toBe(true);
    expect(existsSync('.github/workflows/secrets.yml')).toBe(true);
    for (const m of doc.matchAll(/\]\((docs\/[^)#\s]+)/g)) expect(existsSync(m[1] ?? ''), m[1]).toBe(true);
  });

  it('oracle scripts exist and settings deny the credentials file', () => {
    expect(scripts()['oracle:restore']).toBeDefined();
    expect(scripts()['test:oracle']).toBeDefined();
    expect(read('.claude/settings.json')).toContain('user.properties');
  });

  it('ARCHIVE.md: pnpm scripts it names exist', () => {
    const doc = read('docs/legacy/ARCHIVE.md');
    for (const m of doc.matchAll(/pnpm ([a-z][\w:-]*)/g)) {
      if (['install', 'exec', 'run'].includes(m[1] ?? '')) continue;
      expect(scripts()[m[1] ?? ''], m[1]).toBeDefined();
    }
  });
});
