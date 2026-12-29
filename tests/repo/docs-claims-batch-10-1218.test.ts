import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';
import { existsInRepo, repoEntries } from './helpers/repo-files';

// Batch 10: claims made by README.md, ideas/README.md, .claude/rules/*.md and .claude/skills/*/SKILL.md,
// pinned against the real constants, scripts and files. Test-only: docs and source are not edited.

const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');
const exists = (p: string): boolean => existsSync(join(ROOT, p));
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string>; packageManager: string };
const scripts = new Set(Object.keys(pkg.scripts));

function constNum(src: string, name: string): number {
  const m = new RegExp(`${name}\\s*(?::[^=]+)?=\\s*(\\d+)`).exec(src);
  if (!m) throw new Error(`constant ${name} not found`);
  return Number(m[1]);
}

describe('gpu-pc rules match the job server', () => {
  const rules = read('.claude/rules/gpu-pc.md');
  const ctl = read('tools/gpu-queue/ctl.py');

  it('env knobs and their defaults (4096 MB, 300 s, 12 h, 3 h) match ctl.py', () => {
    expect(ctl).toMatch(/RAM_FLOOR_MB = int\(os\.environ\.get\("TTE_JOBS_RAM_FLOOR_MB"\) or 4096\)/);
    expect(ctl).toMatch(/RESERVE_SECS = int\(os\.environ\.get\("TTE_JOBS_RESERVE_SECS"\) or 300\)/);
    expect(ctl).toMatch(/REUSE_H = float\(os\.environ\.get\("TTE_JOBS_REUSE_H"\) or 12\)/);
    expect(ctl).toMatch(/STALE_QUEUED_H = float\(os\.environ\.get\("TTE_JOBS_STALE_QUEUED_H"\) or 3\)/);
    expect(rules).toContain('under 4096 MB (`TTE_JOBS_RAM_FLOOR_MB`)');
    expect(rules).toContain('(`TTE_JOBS_RESERVE_SECS`)');
    expect(rules).toContain('(default 12 h)');
    expect(rules).toContain('(default 3 h)');
  });

  it('the reservation estimate env names are real (FULL, SHORT, UNIT)', () => {
    for (const k of ['TTE_JOBS_RESERVE_FULL_MB', 'TTE_JOBS_RESERVE_SHORT_MB', 'TTE_JOBS_RESERVE_UNIT_MB']) {
      expect(ctl).toContain(k);
    }
    expect(rules).toContain('full 8 GB, short 5 GB, unit 3 GB');
  });

  it('the tte-key header and the admin token env are implemented in tools/gpu-queue', () => {
    expect(ctl).toContain('tte-key');
    expect(read('tools/gpu-queue/jobs.ts')).toContain('TTE_JOBS_ADMIN_TOKEN');
    expect(rules).toContain('# tte-key: <hex>');
  });

  it('probe backoff is 0, 3, 8 s and the flag TTL is 15 s', () => {
    const probe = read('tools/ci/pc-probe.ts');
    expect(probe).toMatch(/PROBE_BACKOFF_MS: readonly number\[\] = \[0, 3000, 8000\]/);
    expect(constNum(read('tools/ci/pc-flag.ts'), 'FLAG_TTL_SEC')).toBe(15);
    expect(rules).toContain('(0, 3, 8 s)');
    expect(rules).toContain('(`FLAG_TTL_SEC`)');
    expect(probe).toContain('ssh-throttled');
  });

  it('every exit code named for the job server appears in the client or server', () => {
    const code = read('tools/gpu-queue/jobs.ts');
    for (const n of ['93', '94', '97', '78', '77']) expect(code).toContain(n);
    expect(rules).toContain('97 not set up, disk low or version mismatch');
  });

  it('the gpu: scripts named in the rules exist in package.json', () => {
    const named = ['gpu:submit', 'gpu:status', 'gpu:list', 'gpu:log', 'gpu:wait', 'gpu:fetch', 'gpu:cancel'];
    for (const s of [...named, 'gpu:setup', 'gpu:ram-summary', 'gpu:remove', 'gpu:admin', 'pc:gate', 'pc:probe']) {
      expect(scripts.has(s), s).toBe(true);
    }
  });

  it('pre-tool-pc-guard.sh honours TTE_PC_GUARD=warn and TTE_PC_RAW=1 as documented', () => {
    const guard = read('.claude/hooks/pre-tool-pc-guard.sh');
    expect(guard).toContain('TTE_PC_RAW');
    expect(guard).toContain('TTE_PC_GUARD');
    expect(guard).toContain('exit 2');
    expect(rules).toContain('`TTE_PC_GUARD=warn`');
    expect(read('.claude/settings.json')).toContain('pre-tool-pc-guard.sh');
  });
});

describe('coordinator-loop rules match the tools', () => {
  const rules = read('.claude/rules/coordinator-loop.md');

  it('BATTERY_FLOOR_PCT and LAUNCH_FLOOR_GB are both 20, as the rules say', () => {
    expect(constNum(read('tools/ci/pool-battery.ts'), 'BATTERY_FLOOR_PCT')).toBe(20);
    expect(constNum(read('tools/ci/pool-disk.ts'), 'LAUNCH_FLOOR_GB')).toBe(20);
    expect(rules).toContain('at or below 20 %');
    expect(rules).toContain('under 20 GB free');
  });

  it('pool target is slots + 5 with a hard max of 20', () => {
    const src = read('tools/ci/pool-queue-depth.ts');
    expect(constNum(src, 'POOL_BUFFER')).toBe(5);
    expect(constNum(src, 'POOL_HARD_MAX')).toBe(20);
    expect(src).toContain('export function poolTarget');
    expect(rules).toContain('pool = cpu slots + 5');
    expect(rules).toContain('max 20');
  });

  it('cpu slots default to 2 and the docs say so', () => {
    expect(read('tools/ci/cpu-slot.ts')).toContain('TTE_CPU_SLOTS (default 2)');
    expect(rules).toContain('`TTE_CPU_SLOTS`, default 2');
  });

  it('pacingVerdict lives in pool-check.ts and the pool:check exit codes are documented', () => {
    expect(read('tools/ci/pool-check.ts')).toMatch(/export \{[^}]*\bpacingVerdict\b[^}]*\} from '\.\/pool-pacing'/);
    expect(read('tools/ci/pool-pacing.ts')).toContain('export function pacingVerdict');
    for (const s of ['exit 10', 'or 11', 'exit 12', 'exit 13', 'exit 19', 'exit 23', 'exit 15']) expect(rules).toContain(s);
  });

  it('the Stop hook re-blocks up to 4 times and never blocks at load 27 or more', () => {
    const hook = read('.claude/hooks/stop-agent-pool.sh');
    expect(hook).toContain('TTE_POOL_MAX_BLOCKS:-4');
    expect(hook).toContain('TTE_AGENT_POOL');
    expect(hook).toContain('.claude/agent-pool.on');
    expect(hook).toContain('[ "$load" -ge 27 ] && exit 0');
    expect(rules).toContain('re-blocks up to 4 times');
    expect(rules).toContain('Mac load1 is 28 or more');
    expect(rules).toContain('touch .claude/agent-pool.on');
  });

  it('the push slots are 23, 02 and 05 and push-slot.ts mentions them', () => {
    const src = read('tools/ci/push-slot.ts');
    for (const s of ['23', '02', '05']) expect(src).toContain(s);
    expect(rules).toContain('--slot 23|02|05');
  });
});

describe('small rules files', () => {
  it('wait-loops: wait-until.sh defaults and clamps are 1200 s, 3600 s and 300 s', () => {
    const sh = read('tools/ci/wait-until.sh');
    expect(sh).toContain('timeout=1200');
    expect(sh).toContain('Default timeout 1200 s, max 3600 s');
    expect(sh).toContain('max 300 s');
    const rules = read('.claude/rules/wait-loops.md');
    expect(rules).toContain('default 1200 s, max 3600 s; interval max 300 s');
    expect(rules).toContain('exits 0 when the command succeeds and 124 on timeout');
    expect(exists('tests/repo/wait-until.test.ts')).toBe(true);
  });

  it('sim-core: SIM_VERSION, TEAM_STRIDE (2) and TeamField exist where the rule says', () => {
    expect(read('src/core/version.ts')).toMatch(/export const SIM_VERSION = \d+;/);
    const state = read('src/core/sim/state.ts');
    expect(constNum(state, 'TEAM_STRIDE')).toBe(2);
    expect(state).toContain('export const TeamField');
    expect(exists('src/core/rng')).toBe(true);
    expect(exists('docs/legacy/KNOWN-BUGS.md')).toBe(true);
    expect(read('.claude/rules/sim-core.md')).toContain('`TEAM_STRIDE`/`TeamField`');
  });

  it('player-facing-text: the five menu entries match README, and the shared files exist', () => {
    const rule = read('.claude/rules/player-facing-text.md');
    const entries = 'World Tour, Versus, Online, Settings, Help';
    expect(rule).toContain(entries);
    expect(read('README.md')).toContain(entries);
    for (const f of ['main.css', 'Hud.ts', 'action-bar.ts', 'arcade-hud.ts', 'pose-layer.ts']) {
      const hits = execFileSync('git', ['ls-files', '--', `**/${f}`, f], { cwd: ROOT, encoding: 'utf8', timeout: 30_000 }).trim();
      expect(hits, f).not.toBe('');
    }
    expect(exists('src/game/fx')).toBe(true);
    for (const d of ['src/ui', 'src/game/hud', 'src/game/boot']) expect(exists(d), d).toBe(true);
  });

  it('the rules file set is pinned', () => {
    const names = readdirSync(join(ROOT, '.claude/rules'))
      .filter((n) => n.endsWith('.md'))
      .sort();
    expect(names).toEqual([
      'art-autonomy.md',
      'art-efficiency.md',
      'coordinator-loop.md',
      'gpu-pc.md',
      'hero-art.md',
      'multiplayer-loop.md',
      'player-facing-text.md',
      'sim-core.md',
      'wait-loops.md',
    ]);
  });
});

describe('README.md claims', () => {
  const readme = read('README.md');

  it('Node 22 and the pinned pnpm are real', () => {
    expect(readme).toContain('Node 22 (see `.nvmrc`)');
    expect(read('.nvmrc').trim()).toBe('22');
    expect(pkg.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/);
  });

  it('every docs/ link resolves', () => {
    const links = [...readme.matchAll(/\]\((docs\/[^)#]+)/g)].map((m) => m[1] ?? '');
    expect(links.length).toBeGreaterThan(10);
    for (const l of links) expect(exists(l), l).toBe(true);
  });

  it('the legacy tag named in the README exists and war/ is gone', () => {
    const tags = execFileSync('git', ['tag', '-l', 'legacy-crafty-1.0'], { cwd: ROOT, encoding: 'utf8', timeout: 30_000 });
    expect(readme).toContain('legacy-crafty-1.0');
    expect(tags.trim()).toBe('legacy-crafty-1.0');
    expect(existsInRepo(ROOT, 'war')).toBe(false);
  });

  it('every script in the Scripts table is in package.json', () => {
    const names = [...readme.matchAll(/^\| `([a-z][A-Za-z0-9:_-]*)` \|/gm)].map((m) => m[1] ?? '');
    expect(names.length).toBeGreaterThan(8);
    for (const n of names) expect(scripts.has(n), n).toBe(true);
  });

  it('the e2e router and test tools named in the Scripts table exist', () => {
    expect(readme).toContain('tools/ci/e2e-route.ts');
    for (const f of ['tools/ci/e2e-route.ts', 'tools/ci/browser-slot.ts', 'tests/e2e']) expect(exists(f), f).toBe(true);
    expect(readme).toContain('`TTE_ALLOW_MAC_E2E=1`');
  });
});

describe('ideas/README.md claims', () => {
  const doc = read('ideas/README.md');

  it('the four folders plus epics exist and each is described', () => {
    for (const d of ['epics', 'brainstorm', 'in-progress', 'done']) {
      expect(exists(`ideas/${d}`), d).toBe(true);
      expect(doc).toContain(`\`${d}/\``);
    }
  });

  it('the named guard tests and the idea:move script exist', () => {
    for (const t of ['tests/repo/ideas-queue.test.ts', 'tests/repo/ideas-priority.test.ts']) {
      expect(exists(t), t).toBe(true);
      expect(doc).toContain(t.split('/').pop() ?? '');
    }
    expect(scripts.has('idea:move')).toBe(true);
    expect(doc).toContain('pnpm idea:move <slug> <folder>');
    expect(doc).toContain('pool:check --next');
    expect(scripts.has('pool:check')).toBe(true);
  });

  it('every done idea carries status: done (the folder is the status)', () => {
    const dir = join(ROOT, 'ideas/done');
    const bad = readdirSync(dir).filter(
      (n) => n.endsWith('.md') && !/^status: done$/m.test(readFileSync(join(dir, n), 'utf8').split('\n---')[0] ?? ''),
    );
    expect(bad).toEqual([]);
  });
});

describe('.claude/skills claims', () => {
  const dir = join(ROOT, '.claude/skills');
  const names = repoEntries(ROOT, '.claude/skills');

  it('each skill folder has a SKILL.md whose name matches the folder', () => {
    expect(names.length).toBe(12);
    for (const n of names) {
      const text = readFileSync(join(dir, n, 'SKILL.md'), 'utf8');
      expect(text, n).toMatch(new RegExp(`^---\\nname: ${n}\\n`));
    }
  });

  it('pnpm scripts quoted in skills exist in package.json', () => {
    const bad: string[] = [];
    for (const n of names) {
      const text = readFileSync(join(dir, n, 'SKILL.md'), 'utf8');
      for (const m of text.matchAll(/pnpm (?:run )?([a-z][A-Za-z0-9:_-]*)/g)) {
        const s = m[1] ?? '';
        if (s.endsWith(':') || ['exec', 'install', 'dlx', 'add'].includes(s)) continue;
        if (!scripts.has(s)) bad.push(`${n}: ${s}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('tools/ tests/ docs/ paths quoted in skills exist', () => {
    const bad: string[] = [];
    for (const n of names) {
      const text = readFileSync(join(dir, n, 'SKILL.md'), 'utf8');
      for (const m of text.matchAll(/(?:tools|tests|docs)\/[A-Za-z0-9_./-]*[A-Za-z0-9_]/g)) {
        if (!exists(m[0])) bad.push(`${n}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
