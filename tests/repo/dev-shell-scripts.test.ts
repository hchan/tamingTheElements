import { existsSync, readFileSync, statSync } from 'node:fs';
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
