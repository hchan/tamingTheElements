import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { gitInit } from './helpers/git-fixture';

const scratch = join(process.cwd(), '.scratch');
mkdirSync(scratch, { recursive: true });
const root = mkdtempSync(join(scratch, 'relink-cli-'));
const tool = join(process.cwd(), 'tools/ci/idea-relink.ts');
const tsx = join(process.cwd(), 'node_modules/.bin/tsx');
const LINK = 'see [x](../brainstorm/x.md)\n';

function setup(): string {
  mkdirSync(join(root, 'ideas/done'), { recursive: true });
  mkdirSync(join(root, 'ideas/brainstorm'), { recursive: true });
  writeFileSync(join(root, 'ideas/done/x.md'), '# x\n');
  writeFileSync(join(root, 'ideas/done/y.md'), LINK);
  gitInit(root);
  return join(root, 'ideas/done/y.md');
}

afterAll(() => { rmSync(root, { recursive: true, force: true }); });

describe('tools/ci/idea-relink.ts arguments', () => {
  it('rejects an unknown flag with exit 2 and writes nothing; --help exits 0 and writes nothing', () => {
    const md = setup();
    const bad = spawnSync(tsx, [tool, '--chek'], { cwd: root, encoding: 'utf8', timeout: 180_000 });
    expect(bad.status).toBe(2);
    expect(bad.stderr).toContain('--chek');
    expect(readFileSync(md, 'utf8')).toBe(LINK);
    const help = spawnSync(tsx, [tool, '--help'], { cwd: root, encoding: 'utf8', timeout: 180_000 });
    expect(help.status).toBe(0);
    expect(help.stdout).toContain('usage: idea-relink.ts [--check]');
    expect(readFileSync(md, 'utf8')).toBe(LINK);
  });
});
