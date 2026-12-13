import { afterEach, describe, expect, it, vi } from 'vitest';
import { main, type LegacyManifest } from '../../tools/assets/extract-legacy-manifest';

const empty: LegacyManifest = { sprites: {}, mapSprites: {}, backgrounds: {}, sounds: [], sfxSamples: [] };

function run(argv: string[]): { writes: string[]; builds: number; exit: number | null } {
  const writes: string[] = [];
  let builds = 0;
  let exit: number | null = null;
  vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
    exit = code ?? 0;
    throw new Error('exit');
  }) as never);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    main(argv, (j) => writes.push(j), () => (builds++, empty));
  } catch (e) {
    if ((e as Error).message !== 'exit') throw e;
  }
  return { writes, builds, exit };
}

describe('extract-legacy-manifest argv', () => {
  afterEach(() => vi.restoreAllMocks());
  it('--help exits 0 and writes nothing', () => {
    expect(run(['--help'])).toEqual({ writes: [], builds: 0, exit: 0 });
  });
  it('-h exits 0 and writes nothing', () => {
    expect(run(['-h'])).toEqual({ writes: [], builds: 0, exit: 0 });
  });
  it('a stray flag exits 2 and writes nothing', () => {
    expect(run(['--x'])).toEqual({ writes: [], builds: 0, exit: 2 });
  });
  it('no arguments writes the manifest', () => {
    const r = run([]);
    expect(r.writes).toHaveLength(1);
    expect(r.exit).toBeNull();
  });
});
