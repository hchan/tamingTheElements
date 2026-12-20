import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arcadePlayfield, PLAYFIELD_INSET_TOP } from '../../src/core/data/arcade';
import { STREAM_NAMES } from '../../src/core/rng/streams';
import { ABIL_STRIDE, ABILITY_SLOTS, EntityFlag, F64_FIELDS, I32_FIELDS, MAX_ENTITIES, STATUS_SLOTS, STATUS_STRIDE, TEAM_STRIDE } from '../../src/core/sim/state';
import { CLASSIC_BAR_ARENA, DEFAULT_ARENA } from '../../src/core/sim/world';

// Batch 14: README.md, ideas/README.md, docs/ARCHITECTURE.md and docs/PARITY.md claims not pinned by
// architecture-docs-claims / root-docs-claims. Where a doc is loose, the REAL value is pinned (see the drift notes).
const read = (p: string): string => readFileSync(p, 'utf8');
// Parsed from source: importing the driver pulls DOM types into the node-only repo typecheck.
const driverConst = (name: string): number =>
  Number(new RegExp(`export const ${name} = (\\d+);`).exec(read('src/game/loop/fixed-step-driver.ts'))?.[1] ?? NaN);
const MAX_FRAME_MS = driverConst('MAX_FRAME_MS');
const MAX_STEPS_PER_FRAME = driverConst('MAX_STEPS_PER_FRAME');
const readme = read('README.md');
const ideas = read('ideas/README.md');
const arch = read('docs/ARCHITECTURE.md');
const parity = read('docs/PARITY.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string>; engines: { node: string } };
const scripts = pkg.scripts;
const backticked = (s: string): string[] => [...s.matchAll(/`([^`\n]+)`/g)].map((m) => m[1] as string);

describe('README.md', () => {
  const rows = [...readme.matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1] as string);
  const names = rows.flatMap((r) => r.split(' / ')).filter((r) => !r.includes('/'));
  it('the Scripts table lists only scripts that exist in package.json', () => {
    expect(names.length).toBeGreaterThan(20);
    for (const n of names) expect(scripts, `script ${n}`).toHaveProperty(n);
  });
  it('the quickstart commands name existing scripts', () => {
    for (const m of readme.matchAll(/corepack pnpm (dev|build|preview)\b/g)) expect(scripts).toHaveProperty(m[1] as string);
  });
  it('scripts run what their README rows say', () => {
    const want: Record<string, string> = {
      build: 'tsc -b && vite build',
      typecheck: 'tsc -b',
      test: 'vitest run --project core --project repo',
      'test:legacy': 'vitest run --project legacy',
      'test:oracle': 'vitest run --project oracle',
      'test:browser': 'vitest run --project browser',
      format: 'exit 1',
    };
    for (const [name, frag] of Object.entries(want)) expect(scripts[name], name).toContain(frag);
  });
  it('the project-structure table paths and linked docs all exist', () => {
    const paths = [...readme.matchAll(/^\| `([a-z]+\/(?:[a-z]+\/)?)`/gm)].map((m) => m[1] as string);
    expect(paths).toEqual(expect.arrayContaining(['src/core/', 'src/game/', 'src/ui/', 'src/testing/', 'tests/', 'tools/', 'docs/']));
    for (const p of paths) expect(existsSync(p), p).toBe(true);
    for (const m of readme.matchAll(/\]\(((?:docs\/)?[A-Za-z0-9_./-]+\.md)\)/g)) expect(existsSync(m[1] as string), String(m[1])).toBe(true);
  });
  it('the Node pin and the legacy tag it cites exist (.nvmrc is Node 22; engines >=22)', () => {
    expect(read('.nvmrc').trim()).toMatch(/^22\b/);
    expect(pkg.engines.node).toBe('>=22');
    expect(readme).toContain('legacy-crafty-1.0');
    expect(existsSync('docs/legacy/ARCHIVE.md')).toBe(true);
  });
  it('the main menu has the five entries it lists and the intro avoids player-facing ban words', () => {
    expect(readme).toContain('five entries: World Tour, Versus, Online, Settings, Help');
    expect(readme.split('## The game')[0]).not.toMatch(/Classic|Arcade|ruleset/);
  });
  it('states the Pages deploy is cron/manual and not on push', () => {
    expect(readme).toMatch(/once a day \(or on manual dispatch\)[^.]*pushes do not trigger it/);
  });
});

describe('ideas/README.md', () => {
  it('names the idea-move script that exists and its priority/status vocabulary', () => {
    expect(ideas).toContain('pnpm idea:move');
    expect(scripts).toHaveProperty('idea:move');
    expect(ideas).toContain('priority: high | medium | low');
    expect(ideas).toContain('status: idea | planned | in-progress | done | epic');
  });
  it('every epic it links exists in ideas/epics', () => {
    const links = [...ideas.matchAll(/\]\((epics\/[a-z0-9-]+\.md)\)/g)].map((m) => m[1] as string);
    expect(links.length).toBeGreaterThan(20);
    for (const l of new Set(links)) expect(existsSync(`ideas/${l}`), l).toBe(true);
  });
  it('the repo paths it cites exist', () => {
    for (const b of backticked(ideas)) {
      if (/^(tests|tools|src|docs)\/[\w./-]+\.\w+$/.test(b)) expect(existsSync(b), b).toBe(true);
    }
  });
});

describe('docs/ARCHITECTURE.md sim state layout', () => {
  it('MAX_ENTITIES is 64 and the doc says so', () => {
    expect(MAX_ENTITIES).toBe(64);
    expect(arch).toContain('`MAX_ENTITIES = 64`');
  });
  it('F64_FIELDS and I32_FIELDS members appear in the doc in the real order', () => {
    expect(arch).toContain(`(\`F64_FIELDS\`): \`${F64_FIELDS.join(' ')}\``);
    expect(arch).toContain(`(\`I32_FIELDS\`): \`${I32_FIELDS.join(' ')}\``);
  });
  it('TEAM_STRIDE is 2 with the two documented fields; ABILITY_SLOTS is 4 and the doc names all 4 slots', () => {
    expect(TEAM_STRIDE).toBe(2);
    expect(arch).toContain('`activeSlot`, `swapCooldownUntil`');
    expect(ABILITY_SLOTS).toBe(4);
    expect(ABIL_STRIDE).toBe(8);
    expect(arch).toContain('slot 0 primary, 1 secondary, 2 the legacy Capture slot, 3 spare:');
    expect(arch).toContain(`\`ABILITY_SLOTS\` = ${String(ABILITY_SLOTS)})`);
  });
  it('status slots are 8 x 5 ints', () => {
    expect([STATUS_SLOTS, STATUS_STRIDE]).toEqual([8, 5]);
    expect(arch).toContain('id, sourceId, startTick, expireTick');
  });
  it('EntityFlag bits are the six the doc lists, distinct single bits', () => {
    expect(Object.keys(EntityFlag)).toEqual(['alive', 'translucent', 'frozen', 'captured', 'benched', 'dead']);
    expect(Object.values(EntityFlag)).toEqual([1, 2, 4, 8, 16, 32]);
    expect(arch).toContain('alive, translucent, frozen, captured, benched, dead');
  });
  it('the doc says 5 sim RNG streams, equal to STREAM_NAMES', () => {
    expect(STREAM_NAMES).toHaveLength(5);
    expect(arch).toContain('the 5 sim RNG streams');
  });
  it('arenas: Classic y 100..720 (620 high), bar arena 540 high, Arcade playfield y 200..640', () => {
    expect(DEFAULT_ARENA).toEqual({ x: 0, y: 100, w: 1280, h: 620 });
    expect(CLASSIC_BAR_ARENA.h).toBe(540);
    expect(PLAYFIELD_INSET_TOP).toBe(200);
    expect(arcadePlayfield().y).toBe(200);
    expect(arcadePlayfield().y + arcadePlayfield().h).toBe(640);
    expect(arch).toContain('(y 100..720)');
    expect(arch).toContain('(y 200..640');
  });
});

describe('docs/ARCHITECTURE.md fixed-step driver', () => {
  it('250 ms frame clamp and 5 ticks per frame match the driver constants and the diagram', () => {
    expect(MAX_FRAME_MS).toBe(250);
    expect(MAX_STEPS_PER_FRAME).toBe(5);
    expect(arch).toContain('clamps each frame to 250 ms, runs at most 5 ticks of 20 ms');
    expect(arch).toContain('steps < 5');
  });
  it('the five pause reasons it lists exist in the driver source', () => {
    const src = read('src/game/loop/fixed-step-driver.ts');
    for (const r of ['user', 'hidden', 'overlay', 'replay', 'ended']) expect(src, r).toContain(`'${r}'`);
  });
});

describe('docs/PARITY.md', () => {
  const rows = [...parity.matchAll(/^\| ([UCV]\d+) \|.*\| (matches|intentional divergence|open) \|/gm)];
  it('has 71 rows: 39 matches and 32 intentional divergences, none open', () => {
    expect(rows).toHaveLength(71);
    const count = (s: string): number => rows.filter((r) => r[2] === s).length;
    expect([count('matches'), count('intentional divergence'), count('open')]).toEqual([39, 32, 0]);
  });
  it('row ids are unique', () => {
    const ids = rows.map((r) => r[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('U15 end delay: doc and arena-match-end source both say 1200 ms', () => {
    expect(read('src/game/scenes/arena-match-end.ts')).toContain('END_DELAY_MS = 1200');
    expect(parity).toContain('`END_DELAY_MS` 1200');
  });
  it('V05 doc says the play field is 1280x620 (DEFAULT_ARENA), not the 1280x720 of its legacy column', () => {
    expect(parity).toContain('`DEFAULT_ARENA` 1280x620');
    expect([DEFAULT_ARENA.w, DEFAULT_ARENA.h]).toEqual([1280, 620]);
  });
  it('the files it names exist; R7-R9 retirement items are all done', () => {
    for (const p of ['tests/e2e/parity/golden-paths.spec.ts', 'tests/repo/parity.test.ts', 'tests/repo/nightly-push-rest-tier.test.ts']) expect(existsSync(p), p).toBe(true);
    for (const r of ['R7', 'R8', 'R9']) expect(parity).toMatch(new RegExp(`- ${r} \\([^)]*\\): done`));
  });
  it('the sign-off line is still blank (WP 96 pending)', () => {
    expect(parity).toContain('Signed off by: ______ on ______ (WP 96).');
  });
});
