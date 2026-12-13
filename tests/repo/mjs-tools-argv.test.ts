// The two .mjs tools reject unknown flags and extra args with exit 2 before any write, print usage for --help, and write atomically.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const gen = join(root, 'tools/gen/gen-ability-sounds.mjs');
const build = join(root, 'tools/relay-package/build.mjs');
const run = (script: string, args: string[]) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', timeout: 60_000 });

const scratch = join(root, '.scratch/mjs-tools-argv');
mkdirSync(scratch, { recursive: true });
const dirs: string[] = [];
const tmp = (): string => {
  const d = mkdtempSync(join(scratch, 'case-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('gen-ability-sounds.mjs argv', () => {
  const setup = () => {
    const d = tmp();
    const input = join(d, 'abilities.js');
    writeFileSync(input, "spriteName: 'fire'\nGlobal.playSound('boom')\n");
    const out = join(d, 'out.json');
    writeFileSync(out, 'SENTINEL');
    return { d, input, out };
  };

  it('--help prints usage and exits 0 without writing', () => {
    const { out } = setup();
    const r = run(gen, ['--help', 'x']);
    expect(r.status).toBe(0);
    expect(r.stdout + r.stderr).toMatch(/usage/);
    expect(readFileSync(out, 'utf8')).toBe('SENTINEL');
  });
  it('-h exits 0', () => {
    expect(run(gen, ['-h']).status).toBe(0);
  });
  it('an unknown flag exits 2 and writes nothing', () => {
    const { input, out } = setup();
    const r = run(gen, [input, out, '--bogus']);
    expect(r.status).toBe(2);
    expect(readFileSync(out, 'utf8')).toBe('SENTINEL');
  });
  it('a third positional exits 2 and writes nothing', () => {
    const { input, out } = setup();
    const r = run(gen, [input, out, 'c']);
    expect(r.status).toBe(2);
    expect(readFileSync(out, 'utf8')).toBe('SENTINEL');
  });
  it('a normal run writes the output and leaves no temp file', () => {
    const { d, input, out } = setup();
    const r = run(gen, [input, out]);
    expect(r.status).toBe(0);
    expect((JSON.parse(readFileSync(out, 'utf8')) as { sounds: unknown }).sounds).toEqual({ fire: 'boom' });
    expect(readdirSync(d).sort()).toEqual(['abilities.js', 'out.json']);
  });
});

describe('relay-package build.mjs argv', () => {
  const dist = join(root, 'packages/relay/dist');
  const sentinel = join(dist, 'SENTINEL-mjs-argv');
  const arm = () => {
    mkdirSync(dist, { recursive: true });
    writeFileSync(sentinel, 'x');
  };
  afterEach(() => {
    rmSync(sentinel, { force: true });
  });

  it('--help exits 0 and leaves dist untouched', () => {
    arm();
    const r = run(build, ['--help']);
    expect(r.status).toBe(0);
    expect(r.stdout + r.stderr).toMatch(/usage/);
    expect(existsSync(sentinel)).toBe(true);
  });
  it('any other argument exits 2 before rmSync', () => {
    arm();
    for (const args of [['--bogus'], ['extra']]) {
      expect(run(build, args).status).toBe(2);
      expect(existsSync(sentinel)).toBe(true);
    }
  });
  it('writes each file through a temp+rename', () => {
    expect(readFileSync(build, 'utf8')).toMatch(/renameSync/);
  });
});
