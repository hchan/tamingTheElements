import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const script = join(root, 'tools/assets/bake-source-hash.ts');
const pinPath = join(root, 'tools/assets/bake-source.pin.json');
const tsx = join(root, 'node_modules/.bin/tsx');

const run = (args: string[]) => spawnSync(tsx, [script, ...args], { cwd: root, encoding: 'utf8', timeout: 180_000 });

describe('bake-source-hash CLI args', () => {
  it.each([[[]], [['--recrod']], [['--record', '--extra']], [['--record', 'x']]])('rejects %j with exit 2 and leaves the pin alone', (args) => {
    const before = readFileSync(pinPath, 'utf8');
    const r = run(args);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage');
    expect(readFileSync(pinPath, 'utf8')).toBe(before);
  });

  it('--help exits 0 and leaves the pin alone', () => {
    const before = readFileSync(pinPath, 'utf8');
    const r = run(['--help']);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('usage');
    expect(readFileSync(pinPath, 'utf8')).toBe(before);
  });
});
