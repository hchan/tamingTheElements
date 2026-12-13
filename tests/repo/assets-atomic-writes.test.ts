import * as nodeFs from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LOCK_NAME, runBake } from '../../tools/assets/bake-rig';
import { writeSheetOutputs } from '../../tools/assets/pack-sheets';
import { writeAtomic, type AtomicFs } from '../../tools/assets/write-atomic';
import { repoRoot } from '../../tools/repo-root';

const SCRATCH = resolve(repoRoot, '.scratch/assets-atomic-writes-test');
const FIXTURE = resolve(repoRoot, 'tests/fixtures/rigs');
type Fs = AtomicFs & Pick<typeof nodeFs, 'mkdirSync'>;

afterEach(() => { nodeFs.rmSync(SCRATCH, { recursive: true, force: true }); });

/** Real fs whose Nth writeFileSync (1-based) writes half the bytes, then throws, like ENOSPC mid-write. */
function failingFs(failAt: number): { fs: Fs; log: string[] } {
  const log: string[] = [];
  let n = 0;
  const fs: Fs = {
    mkdirSync: nodeFs.mkdirSync,
    renameSync: (a, b) => {
      log.push(`rename ${String(b)}`);
      nodeFs.renameSync(a, b);
    },
    rmSync: nodeFs.rmSync,
    writeFileSync: ((p: nodeFs.PathOrFileDescriptor, data: string | NodeJS.ArrayBufferView) => {
      n++;
      if (n === failAt) {
        nodeFs.writeFileSync(
          p,
          typeof data === 'string'
            ? data.slice(0, 1)
            : new Uint8Array(data.buffer, data.byteOffset, 1),
        );
        throw new Error('ENOSPC');
      }
      nodeFs.writeFileSync(p, data);
    }),
  };
  return { fs, log };
}

describe('writeAtomic', () => {
  it('leaves the old target intact and removes the temp when the write fails', () => {
    nodeFs.mkdirSync(SCRATCH, { recursive: true });
    const p = resolve(SCRATCH, 'a.bin');
    nodeFs.writeFileSync(p, 'old-contents');
    expect(() => { writeAtomic(p, 'new-contents', failingFs(1).fs); }).toThrow('ENOSPC');
    expect(nodeFs.readFileSync(p, 'utf8')).toBe('old-contents');
    expect(nodeFs.readdirSync(SCRATCH)).toEqual(['a.bin']);
  });

  it('writes the same bytes with the real fs and leaves no temp', () => {
    nodeFs.mkdirSync(SCRATCH, { recursive: true });
    const p = resolve(SCRATCH, 'b.bin');
    writeAtomic(p, new Uint8Array([1, 2, 3]));
    expect([...nodeFs.readFileSync(p)]).toEqual([1, 2, 3]);
    expect(nodeFs.readdirSync(SCRATCH)).toEqual(['b.bin']);
  });
});

describe('writeSheetOutputs', () => {
  const pngs = new Map([
    ['a', new Uint8Array([1, 1, 1])],
    ['b', new Uint8Array([2, 2, 2])],
    ['c', new Uint8Array([3, 3, 3])],
  ]);

  it('writes the manifest last, after every PNG', () => {
    const out = resolve(SCRATCH, 'out');
    const { fs, log } = failingFs(0);
    writeSheetOutputs({ pngs }, out, '{}\n', resolve(SCRATCH, 'sheets.json'), fs);
    expect(log.map((l) => l.replace(`rename ${SCRATCH}/`, ''))).toEqual([
      'out/a.png',
      'out/b.png',
      'out/c.png',
      'sheets.json',
    ]);
  });

  it('a failure on the Nth write keeps earlier targets whole, the manifest untouched and no temp behind', () => {
    const out = resolve(SCRATCH, 'out');
    const manifest = resolve(SCRATCH, 'sheets.json');
    nodeFs.mkdirSync(out, { recursive: true });
    nodeFs.writeFileSync(manifest, 'OLD-MANIFEST');
    nodeFs.writeFileSync(resolve(out, 'b.png'), 'OLD-B');
    expect(() => { writeSheetOutputs({ pngs }, out, '{"new":1}\n', manifest, failingFs(2).fs); },
    ).toThrow('ENOSPC');
    expect([...nodeFs.readFileSync(resolve(out, 'a.png'))]).toEqual([1, 1, 1]);
    expect(nodeFs.readFileSync(resolve(out, 'b.png'), 'utf8')).toBe('OLD-B');
    expect(nodeFs.existsSync(resolve(out, 'c.png'))).toBe(false);
    expect(nodeFs.readFileSync(manifest, 'utf8')).toBe('OLD-MANIFEST');
    expect(nodeFs.readdirSync(out).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});

describe('runBake write order', () => {
  const setup = (): { rigsDir: string; sheetsDir: string } => {
    const rigsDir = resolve(SCRATCH, 'rigs');
    nodeFs.cpSync(FIXTURE, rigsDir, { recursive: true });
    return { rigsDir, sheetsDir: resolve(SCRATCH, 'sheets') };
  };

  it('writes the lock last', () => {
    const d = setup();
    const { fs, log } = failingFs(0);
    expect(runBake({ check: false, ...d, fs }).code).toBe(0);
    expect(log.length).toBeGreaterThan(2);
    expect(log[log.length - 1]).toBe(`rename ${resolve(d.rigsDir, LOCK_NAME)}`);
    expect(log.slice(0, -1).some((l) => l.endsWith(LOCK_NAME))).toBe(false);
  });

  it('a failure mid-loop writes no lock and leaves no truncated frame', () => {
    const d = setup();
    const { fs } = failingFs(3);
    expect(() => runBake({ check: false, ...d, fs })).toThrow('ENOSPC');
    expect(nodeFs.existsSync(resolve(d.rigsDir, LOCK_NAME))).toBe(false);
    const files = (nodeFs.readdirSync(d.sheetsDir, { recursive: true }) as string[]).filter(
      (f) => f.endsWith('.png') || f.endsWith('.tmp'),
    );
    expect(files.filter((f) => f.endsWith('.tmp'))).toEqual([]);
    expect(files).toHaveLength(2);
  });
});
