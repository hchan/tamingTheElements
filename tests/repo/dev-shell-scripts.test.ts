import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPTS = [
  'tools/dev/play-local.sh',
  'tools/dev/pc-setup.sh',
  'tools/dev/remote-run.sh',
  'tools/sbom/sbom.sh',
  'tools/sim/ai-measure.sh',
];

// Known exceptions, reported rather than fixed (this test is read-only).
// tools/sbom/sbom.sh is committed mode 100644; it is run as `sh tools/sbom/sbom.sh`.
const NOT_EXECUTABLE = new Set(['tools/sbom/sbom.sh']);

// pnpm subcommands that are not package.json scripts.
const PNPM_BUILTINS = new Set(['install', 'i', 'exec', 'run', 'dlx', 'add', 'remove', 'store']);

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

function pnpmScripts(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    if (line.trimStart().startsWith('#')) continue;
    for (const m of line.matchAll(/\bpnpm\s+((?:-\S+\s+)*)([A-Za-z][\w:.-]*)/g)) {
      const name = m[2] ?? '';
      if (!PNPM_BUILTINS.has(name)) out.push(name);
    }
  }
  return out;
}

function toolPaths(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\btools\/[\w./-]*[\w/]/g)) out.push(m[0]);
  return out;
}

describe('dev shell scripts contract', () => {
  describe.each(SCRIPTS)('%s', (script) => {
    const text = readFileSync(script, 'utf8');

    it('starts with a shebang', () => {
      expect(text.startsWith('#!')).toBe(true);
    });

    it('has the executable bit', () => {
      const exec = (statSync(script).mode & 0o111) !== 0;
      expect(exec || NOT_EXECUTABLE.has(script)).toBe(true);
    });

    it('names only pnpm scripts that exist in package.json', () => {
      for (const name of pnpmScripts(text)) {
        expect(pkg.scripts[name], `pnpm ${name} in ${script}`).toEqual(expect.any(String));
      }
    });

    it('names only tools/ paths that resolve', () => {
      for (const p of toolPaths(text)) {
        expect(existsSync(p), `${p} in ${script}`).toBe(true);
      }
    });
  });
});

describe('play-local.sh argument validation', () => {
  const root = process.cwd();
  const script = join(root, 'tools/dev/play-local.sh');

  function run(args: string[]): { status: number | null; out: string; err: string; marker: boolean } {
    const dir = mkdtempSync(join(root, '.scratch', 'play-local-'));
    try {
      const marker = join(dir, 'marker');
      const bin = join(dir, 'bin');
      mkdirSync(bin);
      for (const cmd of ['corepack', 'open']) {
        writeFileSync(join(bin, cmd), `#!/bin/sh\necho ${cmd} >> '${marker}'\nexit 1\n`);
        chmodSync(join(bin, cmd), 0o755);
      }
      const r = spawnSync('sh', [script, ...args], {
        encoding: 'utf8',
        timeout: 60_000,
        env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ''}`, NO_OPEN: '1', PLAY_LOCAL_LOG: join(dir, 'log') },
      });
      return { status: r.status, out: r.stdout, err: r.stderr, marker: existsSync(marker) };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it.each(['--help', '-h'])('%s prints usage, exits 0, starts nothing', (flag) => {
    const r = run([flag]);
    expect(r.status).toBe(0);
    expect(r.out).toMatch(/Usage:/);
    expect(r.marker).toBe(false);
  });

  it.each([[['prview']], [['dev', 'abc']], [['preview', '80x']]])('rejects %j with exit 2', (args) => {
    const r = run(args);
    expect(r.status).toBe(2);
    expect(r.err).toMatch(/Usage:/);
    expect(r.marker).toBe(false);
  });
});
