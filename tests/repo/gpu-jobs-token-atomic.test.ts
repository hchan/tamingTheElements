import { describe, expect, it } from 'vitest';
import type { AtomicFs } from '../../tools/assets/write-atomic';
import { saveToken } from '../../tools/gpu-queue/jobs';

type Call = { op: string; args: unknown[] };

/** Fake fs over a path -> content map; records calls. Never touches the disk or a real token. */
function fakeFs(failRename: boolean): { fs: AtomicFs; files: Map<string, string>; calls: Call[] } {
  const files = new Map<string, string>([['/cfg/token', 'OLD\n']]);
  const calls: Call[] = [];
  const fs = {
    writeFileSync: (p: string, d: string, o?: { mode?: number }) => {
      calls.push({ op: 'write', args: [p, o?.mode] });
      files.set(p, d);
    },
    renameSync: (a: string, b: string) => {
      calls.push({ op: 'rename', args: [a, b] });
      if (failRename) throw new Error('EIO');
      files.set(b, files.get(a) as string);
      files.delete(a);
    },
    rmSync: (p: string) => {
      calls.push({ op: 'rm', args: [p] });
      files.delete(p);
    },
  } as unknown as AtomicFs;
  return { fs, files, calls };
}

describe('gpu:setup token write is atomic', () => {
  it('writes a 0600 temp file in the same dir and renames it onto token', () => {
    const { fs, files, calls } = fakeFs(false);
    saveToken('/cfg', 'NEW', fs);
    const w = calls.find((c) => c.op === 'write') as Call;
    const r = calls.find((c) => c.op === 'rename') as Call;
    expect(w.args[1]).toBe(0o600);
    expect(w.args[0]).not.toBe('/cfg/token');
    expect(String(w.args[0]).startsWith('/cfg/')).toBe(true);
    expect(r.args).toEqual([w.args[0], '/cfg/token']);
    expect(files.get('/cfg/token')).toBe('NEW\n');
  });

  it('removes the temp and keeps the old token when rename throws', () => {
    const { fs, files, calls } = fakeFs(true);
    expect(() => { saveToken('/cfg', 'NEW', fs); }).toThrow('EIO');
    const w = calls.find((c) => c.op === 'write') as Call;
    expect(calls.some((c) => c.op === 'rm' && c.args[0] === w.args[0])).toBe(true);
    expect(files.has(w.args[0] as string)).toBe(false);
    expect(files.get('/cfg/token')).toBe('OLD\n');
  });
});
