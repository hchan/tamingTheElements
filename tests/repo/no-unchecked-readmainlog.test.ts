import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// readMainLog returned [] on a git failure (a silent "0 missed"); only readMainLogChecked may exist.
const WORD = /\breadMainLog\b/;

function filesNamingReadMainLog(root: string): string[] {
  const hits: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules') continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|mts|js|mjs|sh)$/.test(name) && WORD.test(readFileSync(p, 'utf8'))) hits.push(p);
    }
  };
  walk(root);
  return hits;
}

describe('no unchecked readMainLog', () => {
  it('no file under tools/ names readMainLog (readMainLogChecked is fine)', () => {
    expect(filesNamingReadMainLog(join(process.cwd(), 'tools'))).toEqual([]);
  });
  it('the scan detects a planted use and ignores the checked name', () => {
    const dir = join(process.cwd(), '.scratch', 'no-unchecked-readmainlog-fixture');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'bad.ts'), "import { readMainLog } from './gate-miss';\n");
    writeFileSync(join(dir, 'ok.ts'), "import { readMainLogChecked } from './gate-miss';\n");
    expect(filesNamingReadMainLog(dir).map((p) => p.split('/').pop())).toEqual(['bad.ts']);
    rmSync(dir, { recursive: true, force: true });
  });
});
