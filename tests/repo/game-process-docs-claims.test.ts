import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARENA_HEIGHT, ARENA_WIDTH, CAPTURE_HEALTH_FRACTION, CHARACTER_HEIGHT, CHARACTER_WIDTH, GARRISON_MAX_SIZE, REST_HEAL_FRACTION_PER_SEC, SWAP_COOLDOWN_TICKS } from '../../src/core/data/chapters';
import { CHARACTERS } from '../../src/core/data/characters';
import { DEFAULT_DIFFICULTY, DEFAULT_DISPLAY_SCALE, DIFFICULTY } from '../../src/core/data/settings';
import { EXIT_MARKED, EXIT_NEEDS_FIX, EXIT_UNAVAILABLE, MISSED_PUSH_CHECK_HOUR } from '../../tools/ci/nightly-diagnose';
import { PC_GATE_INTERVAL_SEC } from '../../tools/ci/nightly-install';
import { RUNNING_CANCEL_MS, STALE_PENDING_MS, SUPERSEDE_PENDING_MS, WINDOW_START_MIN } from '../../tools/ci/pc-gate-logic';

/** Factual claims in docs/GAME-DESIGN.md, docs/PROCESS-FLOW.md and docs/BALANCE-24-REPORT.md match code and data. */
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const design = read('docs/GAME-DESIGN.md');
const flow = read('docs/PROCESS-FLOW.md');
const report = read('docs/BALANCE-24-REPORT.md');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
const paths = (md: string): string[] => [...new Set([...md.matchAll(/`((?:tools|src|tests|docs|ideas)\/[A-Za-z0-9_./-]+\.(?:ts|json|md|sh|tmpl))`/g)].map((m) => m[1] ?? ''))];

describe('docs/GAME-DESIGN.md', () => {
  it('states the roster size: 24 playable heroes plus Eternal Void and Dummy', () => {
    expect(CHARACTERS.length).toBe(26);
    expect(design).toContain('26 entries: 24 playable heroes');
  });
  it('states the combat constants', () => {
    expect([CHARACTER_WIDTH, CHARACTER_HEIGHT, ARENA_WIDTH, ARENA_HEIGHT, GARRISON_MAX_SIZE]).toEqual([80, 80, 1280, 720, 10]);
    expect(design).toContain('1280x720');
    expect(design).toContain('base character box 80x80');
    expect(SWAP_COOLDOWN_TICKS).toBe(250);
    expect(design).toContain('Swap cooldown 5000 ms (250 ticks)');
    expect(CAPTURE_HEALTH_FRACTION).toBe(0.25);
    expect(REST_HEAL_FRACTION_PER_SEC).toBe(0.005);
  });
  it('lists the difficulty presets and the defaults', () => {
    expect(Object.values(DIFFICULTY)).toEqual([0.25, 0.66, 0.85, 1.12, 1.5]);
    expect(design).toContain('Easy 0.25, Casual 0.66 (default), Normal\n0.85, Hard 1.12, WTF 1.5');
    expect([DEFAULT_DIFFICULTY, DEFAULT_DISPLAY_SCALE]).toEqual([0.66, 1.25]);
  });
  it('every path and pnpm script it names exists', () => {
    for (const p of paths(design)) expect(existsSync(resolve(root, p)), p).toBe(true);
    for (const m of design.matchAll(/`pnpm ([a-z:0-9-]+)`/g)) expect(scripts[m[1] ?? ''], m[1]).toBeDefined();
  });
});

describe('docs/PROCESS-FLOW.md', () => {
  it('every path and pnpm script it names exists', () => {
    for (const p of paths(flow)) expect(existsSync(resolve(root, p)), p).toBe(true);
    for (const m of flow.matchAll(/`pnpm ([a-z:0-9-]+)(?: |`)/g)) expect(scripts[m[1] ?? ''], m[1]).toBeDefined();
  });
  it('its PC gate timers match the code constants', () => {
    expect(WINDOW_START_MIN).toBe(22 * 60 + 30);
    expect(flow).toContain('`WINDOW_START_MIN` 22:30');
    expect(SUPERSEDE_PENDING_MS).toBe(30 * 60_000);
    expect(STALE_PENDING_MS).toBe(60 * 60_000);
    expect(RUNNING_CANCEL_MS).toBe(45 * 60_000);
    expect(flow).toContain('`SUPERSEDE_PENDING_MS` 30 min and `STALE_PENDING_MS` 60 min');
    expect(flow).toContain('`RUNNING_CANCEL_MS` 45 min');
    expect(PC_GATE_INTERVAL_SEC).toBe(300);
    expect(flow).toContain('every 300 s');
  });
  it('its nightly:diagnose exit codes and check hour match the code', () => {
    expect([EXIT_NEEDS_FIX, EXIT_MARKED, EXIT_UNAVAILABLE, MISSED_PUSH_CHECK_HOUR]).toEqual([20, 21, 22, 5]);
    expect(flow).toContain('exits 20 (`EXIT_NEEDS_FIX`), 21 (`EXIT_MARKED`), 22 (`EXIT_UNAVAILABLE`');
  });
  it('names all three raw lanes and where RawLane lives', () => {
    const src = read('tools/gpu-queue/client-pure.ts');
    for (const lane of ['cpu-short', 'cpu-full', 'cpu-unit']) {
      expect(src).toContain(`'${lane}'`);
      expect(flow).toContain(`\`${lane}\``);
    }
    expect(flow).toContain('`tools/gpu-queue/client-pure.ts`');
  });
});

describe('docs/BALANCE-24-REPORT.md', () => {
  it('lists 24 heroes per table, all real characters', () => {
    const rows = [...report.matchAll(/^\| ([a-z]+) \| [\d.]+ \|/gm)].map((m) => m[1] ?? '');
    expect(rows.length).toBe(24);
    const ids = new Set(CHARACTERS.map((c) => String(c.id).toLowerCase()));
    for (const r of rows) expect(ids.has(r), r).toBe(true);
  });
  it('its follow-up ideas exist where it says', () => {
    expect(report).toContain('ideas/done/balance-24-report-<hero>.md');
    expect(existsSync(resolve(root, 'ideas/done/balance-24-report-hard-ai-spread.md'))).toBe(true);
    expect(existsSync(resolve(root, 'ideas/brainstorm/balance-24-report-hard-ai-spread.md'))).toBe(false);
  });
  it('its command uses flags the runner supports and its paths exist', () => {
    const run = read('tools/sim/run-match.ts');
    for (const f of ['--tournament', '--json', '--ruleset', '--roster', '--team-size', '--ai-level', '--seeds', '--seed']) {
      expect(report).toContain(f);
      expect(run).toContain(f);
    }
    expect(scripts['sim:match']).toContain('tools/sim/run-match.ts');
    expect(existsSync(resolve(root, 'tools/ci/cpu-slot.ts'))).toBe(true);
  });
});
