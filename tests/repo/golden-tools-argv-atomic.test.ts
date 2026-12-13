import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { main, type GoldenFs } from '../../tools/gen/record-golden';
import * as nodeFs from 'node:fs';

function quiet<T>(f: () => T): T {
  const spies = [vi.spyOn(console, 'log').mockImplementation(() => undefined), vi.spyOn(console, 'error').mockImplementation(() => undefined)];
  try {
    return f();
  } finally {
    for (const s of spies) s.mockRestore();
  }
}

describe('golden:record argv and atomic writes', () => {
  it('returns 2 on an unknown flag or bad ruleset and writes nothing', () => {
    const build = vi.fn(() => []);
    expect(quiet(() => main(['--bogus'], { build }))).toBe(2);
    expect(quiet(() => main(['--ruleset', 'nope'], { build }))).toBe(2);
    expect(build).not.toHaveBeenCalled();
  });

  it('returns 0 on --help without recording', () => {
    const build = vi.fn(() => []);
    expect(quiet(() => main(['--help'], { build }))).toBe(0);
    expect(build).not.toHaveBeenCalled();
  });

  it('a throwing recorder leaves every fixture byte-identical', () => {
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'golden-'));
    const a = join(dir, 'a.json');
    writeFileSync(a, 'old-a');
    const fs: GoldenFs = { ...nodeFs };
    const writes = vi.spyOn(fs, 'writeFileSync');
    const build = () => {
      throw new Error('record failed');
    };
    expect(() => quiet(() => main([], { build, fs }))).toThrow('record failed');
    expect(writes).not.toHaveBeenCalled();
    expect(readFileSync(a, 'utf8')).toBe('old-a');
    expect(readdirSync(dir)).toEqual(['a.json']);
  });

  it('a failing write leaves no temp file and the target intact', () => {
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'golden-'));
    const a = join(dir, 'a.json');
    writeFileSync(a, 'old-a');
    const fs: GoldenFs = { ...nodeFs, renameSync: () => { throw new Error('rename failed'); } };
    const build = () => [{ url: pathToFileURL(a), text: 'new-a', ticks: 1 }];
    expect(() => quiet(() => main([], { build, fs }))).toThrow('rename failed');
    expect(readFileSync(a, 'utf8')).toBe('old-a');
    expect(readdirSync(dir)).toEqual(['a.json']);
  });

  it('a rename failing on the second golden leaves every golden unchanged and no temp files', () => {
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'golden-'));
    const a = join(dir, 'a.json');
    const b = join(dir, 'b.json');
    writeFileSync(a, 'old-a');
    writeFileSync(b, 'old-b');
    const fs: GoldenFs = {
      ...nodeFs,
      renameSync: (from, to) => {
        if (/b\.json\.(new|tmp)$/.test(String(from))) throw new Error('rename failed');
        nodeFs.renameSync(from, to);
      },
    };
    const build = () => [
      { url: pathToFileURL(a), text: 'new-a', ticks: 1 },
      { url: pathToFileURL(b), text: 'new-b', ticks: 1 },
    ];
    expect(() => quiet(() => main([], { build, fs }))).toThrow('rename failed');
    expect(readFileSync(a, 'utf8')).toBe('old-a');
    expect(readFileSync(b, 'utf8')).toBe('old-b');
    expect(readdirSync(dir).sort()).toEqual(['a.json', 'b.json']);
  });

  it('a successful run replaces every golden and leaves no temp or backup files', () => {
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'golden-'));
    const a = join(dir, 'a.json');
    const b = join(dir, 'b.json');
    writeFileSync(a, 'old-a');
    const build = () => [
      { url: pathToFileURL(a), text: 'new-a', ticks: 1 },
      { url: pathToFileURL(b), text: 'new-b', ticks: 1 },
    ];
    expect(quiet(() => main([], { build }))).toBe(0);
    expect(readFileSync(a, 'utf8')).toBe('new-a');
    expect(readFileSync(b, 'utf8')).toBe('new-b');
    expect(readdirSync(dir).sort()).toEqual(['a.json', 'b.json']);
  });

  it('a target path is never absent during the swap, and failure leaves only the goldens', () => {
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'golden-'));
    const a = join(dir, 'a.json');
    const b = join(dir, 'b.json');
    writeFileSync(a, 'old-a');
    writeFileSync(b, 'old-b');
    const absent: string[] = [];
    const fs: GoldenFs = {
      ...nodeFs,
      renameSync: (from, to) => {
        for (const t of [a, b]) if (!nodeFs.existsSync(t)) absent.push(`${String(from)}->${String(to)}`);
        if (String(from) === `${b}.new`) throw new Error('rename failed');
        nodeFs.renameSync(from, to);
      },
    };
    const build = () => [
      { url: pathToFileURL(a), text: 'new-a', ticks: 1 },
      { url: pathToFileURL(b), text: 'new-b', ticks: 1 },
    ];
    expect(() => quiet(() => main([], { build, fs }))).toThrow('rename failed');
    expect(absent).toEqual([]);
    expect(readFileSync(a, 'utf8')).toBe('old-a');
    expect(readdirSync(dir).sort()).toEqual(['a.json', 'b.json']);
  });

  it('a failing rollback rename keeps going: other targets restored, the failed .bak kept and named, original error rethrown', () => {
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'golden-'));
    const [a, b, c] = ['a.json', 'b.json', 'c.json'].map((n) => join(dir, n)) as [string, string, string];
    for (const [p, v] of [[a, 'old-a'], [b, 'old-b'], [c, 'old-c']] as const) writeFileSync(p, v);
    const fs: GoldenFs = {
      ...nodeFs,
      renameSync: (from, to) => {
        if (String(from) === `${c}.new`) throw new Error('swap failed');
        if (String(from) === `${b}.bak`) throw new Error('rollback failed');
        nodeFs.renameSync(from, to);
      },
    };
    const build = () => [
      { url: pathToFileURL(a), text: 'new-a', ticks: 1 },
      { url: pathToFileURL(b), text: 'new-b', ticks: 1 },
      { url: pathToFileURL(c), text: 'new-c', ticks: 1 },
    ];
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      expect(() => main([], { build, fs })).toThrow('swap failed');
      const lines = err.mock.calls.map((x) => String(x[0]));
      expect(lines.some((l) => l.includes(`${b}.bak`) && !l.includes(`${a}.bak`))).toBe(true);
    } finally {
      err.mockRestore();
    }
    expect(readFileSync(a, 'utf8')).toBe('old-a');
    expect(readFileSync(c, 'utf8')).toBe('old-c');
    expect(readFileSync(b, 'utf8')).toBe('new-b');
    expect(readFileSync(`${b}.bak`, 'utf8')).toBe('old-b');
    expect(readdirSync(dir).sort()).toEqual(['a.json', 'b.json', 'b.json.bak', 'c.json']);
  });

  it('balance.ts and record-golden.ts write only through writeAtomic', () => {
    for (const f of ['tools/sim/balance.ts', 'tools/gen/record-golden.ts']) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/\bwriteFileSync\b/);
      expect(src, f).toMatch(/writeAtomic\(/);
    }
  });
});
