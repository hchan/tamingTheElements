import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IDEA_FOLDERS } from '../../tools/ci/idea-move';

/** ideas/README.md claims checked against the repo: folders, pnpm scripts, cited paths, the move command and the documented statuses. */
const root = resolve(__dirname, '../..');
const readme = readFileSync(resolve(root, 'ideas/README.md'), 'utf8');
const scripts = (JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts;

describe('ideas/README.md claims', () => {
  it('names every folder idea:move can target, and each exists (in-progress may be empty)', () => {
    for (const f of [...IDEA_FOLDERS, 'epics']) {
      expect(readme, `README must mention \`${f}/\``).toContain(`\`${f}/\``);
      if (f !== 'in-progress') expect(existsSync(resolve(root, 'ideas', f)), `ideas/${f}`).toBe(true);
    }
  });

  it('every `pnpm <script>` it cites is a package.json script', () => {
    const cited = [...readme.matchAll(/pnpm ([a-z][\w:-]*)/g)].map((m) => m[1] as string);
    for (const s of cited) expect(scripts[s], `pnpm ${s}`).toBeDefined();
  });

  it('every tests/, tools/ or docs/ path it cites exists', () => {
    const paths = [...readme.matchAll(/`((?:tests|tools|docs)\/[\w./-]+\.\w+)`/g)].map((m) => m[1] as string);
    for (const p of paths) expect(existsSync(resolve(root, p)), p).toBe(true);
  });

  it('tells readers to move files with pnpm idea:move, not bare git mv', () => {
    expect(readme).toContain('pnpm idea:move');
    expect(readme).not.toMatch(/Move a file with `git mv`/);
  });

  it('documents the statuses and priorities the lint tests accept', () => {
    expect(readme).toContain('status: idea | planned | in-progress | done | epic');
    expect(readme).toContain('priority: high | medium | low');
  });
});
