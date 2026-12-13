import * as nodeFs from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { main, type IntegrateDeps } from '../../tools/assets/splash-gen/integrate';
import { repoRoot } from '../../tools/repo-root';

const SCRATCH = resolve(repoRoot, '.scratch/splash-integrate-atomic-test');
afterEach(() => { nodeFs.rmSync(SCRATCH, { recursive: true, force: true }); vi.restoreAllMocks(); });

function setup(failAt: number): { argv: string[]; deps: IntegrateDeps; out: string } {
  nodeFs.rmSync(SCRATCH, { recursive: true, force: true });
  nodeFs.mkdirSync(resolve(SCRATCH, 'out'), { recursive: true });
  const approval: Record<string, unknown> = {};
  for (const el of ['fire', 'water', 'earth']) {
    const f = `bd_plate_${el}_r1_1_64x32.png`;
    nodeFs.writeFileSync(resolve(SCRATCH, 'out', f), 'png');
    approval[`bd_plate_${el}`] = { approved: f, reviewer: 'art-director', beats_shipped: true };
  }
  nodeFs.writeFileSync(resolve(SCRATCH, 'approval.json'), JSON.stringify(approval));
  let n = 0;
  const deps: IntegrateDeps = {
    fs: {
      ...nodeFs,
      writeFileSync: ((p: nodeFs.PathOrFileDescriptor, d: string | NodeJS.ArrayBufferView) => {
        if (String(p).endsWith('.tmp') && ++n === failAt) {
          nodeFs.writeFileSync(p, 'x');
          throw new Error('ENOSPC');
        }
        nodeFs.writeFileSync(p, d);
      }),
    },
    convert: (_j, dst) => { nodeFs.writeFileSync(dst, 'webp-bytes'); },
    outRoot: resolve(SCRATCH, 'public'),
    log: () => undefined,
  };
  return { argv: [resolve(SCRATCH, 'approval.json')], deps, out: resolve(SCRATCH, 'public', 'img/splash') };
}

describe('splash integrate', () => {
  it('writes images then splash.json, no leftovers', () => {
    const { argv, deps, out } = setup(0);
    expect(main(argv, deps)).toBe(0);
    expect(nodeFs.readdirSync(out).sort()).toEqual(['plate-earth.webp', 'plate-fire.webp', 'plate-water.webp', 'splash.json']);
  });
  it('a failing 2nd write keeps the 1st whole, leaves no tmp and no manifest', () => {
    const { argv, deps, out } = setup(2);
    expect(() => main(argv, deps)).toThrow('ENOSPC');
    expect(nodeFs.readdirSync(out)).toEqual(['plate-fire.webp']);
    expect(nodeFs.readFileSync(resolve(out, 'plate-fire.webp'), 'utf8')).toBe('webp-bytes');
  });
  it('a failing manifest write keeps the images and no splash.json', () => {
    const { argv, deps, out } = setup(4);
    expect(() => main(argv, deps)).toThrow('ENOSPC');
    expect(nodeFs.readdirSync(out).sort()).toEqual(['plate-earth.webp', 'plate-fire.webp', 'plate-water.webp']);
  });
  it.each([['--help'], ['--bogus'], ['-h']])('unknown flag %s exits 2 and writes nothing', (flag) => {
    const { argv, deps } = setup(0);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(main([flag, ...argv], deps)).toBe(2);
    expect(nodeFs.existsSync(resolve(SCRATCH, 'public'))).toBe(false);
  });
});
