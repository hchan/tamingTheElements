import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import * as barrel from '../../tools/ci/pool-check-next';
import { UNTESTED_CAP, readTsTree, untestedLines, untestedModules, untestedSkipSlugs, untestedToolFiles } from '../../tools/ci/pool-untested';

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

describe('pool-untested (split from pool-check-next)', () => {
  it('pool-check-next still re-exports the same helpers', () => {
    expect(barrel.untestedLines).toBe(untestedLines);
    expect(barrel.untestedModules).toBe(untestedModules);
    expect(barrel.readTsTree).toBe(readTsTree);
    expect(barrel.UNTESTED_CAP).toBe(UNTESTED_CAP);
  });

  it('untestedLines caps and appends a count unless all is set', () => {
    const many = Array.from({ length: UNTESTED_CAP + 3 }, (_, i) => `src/ui/m${String(i)}.ts`);
    expect(untestedLines(many)).toHaveLength(UNTESTED_CAP + 1);
    expect(untestedLines(many).at(-1)).toBe('untested: 3 more');
    expect(untestedLines(many, true)).toHaveLength(UNTESTED_CAP + 3);
  });

  it('untestedModules lists a module no test imports', () => {
    const files = new Map([
      ['src/ui/used.ts', 'export const a = 1;'],
      ['src/ui/gap.ts', 'export const b = 2;'],
      ['tests/x.test.ts', 'import { a } from "../src/ui/used";'],
    ]);
    expect(untestedModules(files)).toEqual(['src/ui/gap.ts']);
  });

  it('untestedToolFiles covers every tools/<dir>, not only tools/ci', () => {
    const body = (n: number): string => Array.from({ length: n }, (_, i) => `export const v${String(i)} = ${String(i)};`).join('\n');
    const files = new Map([
      ['tools/sim/run-match-sim.ts', body(60)],
      ['tools/ci/pc-gate-status.ts', body(60)],
      ['tools/ci/tested-one.ts', body(60)],
      ['tools/sim/tiny.ts', body(10)],
      ['tools/gen/record-golden.ts', body(60)],
      ['tools/assets/gen-art.ts', body(60)],
      ['tests/repo/t.test.ts', "import { v0 } from '../../tools/ci/tested-one';"],
    ]);
    expect(untestedToolFiles(files)).toEqual(['tools/ci/pc-gate-status.ts', 'tools/sim/run-match-sim.ts']);
    expect(untestedModules(files)).toContain('tools/sim/run-match-sim.ts');
  });

  it('readTsTree reads .ts files and skips node_modules and dot dirs', () => {
    const top = mkdtempSync(join(process.cwd(), '.scratch', 'untested-'));
    dirs.push(top);
    mkdirSync(join(top, 'src', 'node_modules'), { recursive: true });
    mkdirSync(join(top, 'src', '.hidden'), { recursive: true });
    writeFileSync(join(top, 'src', 'a.ts'), 'export {};');
    writeFileSync(join(top, 'src', 'node_modules', 'b.ts'), 'x');
    writeFileSync(join(top, 'src', '.hidden', 'c.ts'), 'x');
    expect([...readTsTree(top).keys()]).toEqual(['src/a.ts']);
  });

  const longBody = `export const x = 1;\n${'// pad\n'.repeat(45)}`;
  it('untestedToolFiles skips a tool whose sibling -summarize module a test imports (tour-opening-damage)', () => {
    const files = new Map([
      ['tools/sim/tour-opening-damage.ts', longBody],
      ['tools/sim/tour-opening-damage-summarize.ts', longBody],
      ['tools/sim/other-gap.ts', longBody],
      ['tests/repo/tour-opening-damage.test.ts', "import { s } from '../../tools/sim/tour-opening-damage-summarize';"],
    ]);
    expect(untestedToolFiles(files)).toEqual(['tools/sim/other-gap.ts']);
  });

  it('untestedToolFiles counts a test that spawns the script by its tools/<dir>/<name>.ts path (no-export CLI scripts)', () => {
    const files = new Map([
      ['tools/dev/spawned.ts', longBody],
      ['tools/dev/gap.ts', longBody],
      ['tests/repo/spawned.test.ts', "const SCRIPT = join(ROOT, 'tools/dev/spawned.ts');"],
    ]);
    expect(untestedToolFiles(files)).toEqual(['tools/dev/gap.ts']);
  });

  it('untestedModules skips slugs with a done or brainstorm idea or a live claim', () => {
    const files = new Map([['tools/sim/tour-opening-damage.ts', longBody], ['tools/qa/playthrough.ts', longBody]]);
    expect(untestedModules(files)).toHaveLength(2);
    expect(untestedModules(files, new Set(['untested-tour-opening-damage']))).toEqual(['tools/qa/playthrough.ts']);
    const top = mkdtempSync(join(process.cwd(), '.scratch', 'untested-'));
    dirs.push(top);
    mkdirSync(join(top, 'ideas/done'), { recursive: true });
    mkdirSync(join(top, 'ideas/brainstorm'), { recursive: true });
    writeFileSync(join(top, 'ideas/done/untested-tour-opening-damage.md'), '---\nstatus: done\n---\n');
    writeFileSync(join(top, 'ideas/brainstorm/untested-playthrough.md'), '---\nstatus: idea\n---\n');
    expect([...untestedSkipSlugs(top, ['untested-claimed', 'other'])].sort())
      .toEqual(['untested-claimed', 'untested-playthrough', 'untested-tour-opening-damage']);
  });

  it('untestedToolFiles counts a test that spawns a tools/sim script by name through tool-cli-run runTool', () => {
    const files = new Map([
      ['tools/sim/level-order-cli.ts', longBody],
      ['tools/sim/gap-cli.ts', longBody],
      ['tests/sim/a.test.ts', "import { runTool } from './tool-cli-run';\nrunTool('level-order-cli.ts', []);"],
      ['tests/sim/b.test.ts', "const note = 'gap-cli.ts'; // no runTool import\nrunTool('gap-cli.ts', []);"],
    ]);
    expect(untestedToolFiles(files)).toEqual(['tools/sim/gap-cli.ts']);
  });
});
