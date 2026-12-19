import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

// Pins docs/CLAUDE-SETUP.md against .claude/ (settings, hooks, agents, skills, workflow).
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const doc = read('docs/CLAUDE-SETUP.md');
const settings = JSON.parse(read('.claude/settings.json')) as {
  permissions: { allow: string[]; deny: string[] };
  hooks: Record<string, { matcher?: string; hooks: { command: string }[] }[]>;
};

/** The first backticked cell of each table row whose first cell matches `re`. */
const firstCells = (re: RegExp): string[] =>
  doc.split('\n').flatMap((line) => {
    const m = /^\|\s*(`[^|]+`(?:,\s*`[^|]+`)*)\s*\|/.exec(line);
    return m && re.test(m[1] as string) ? [...(m[1] as string).matchAll(/`([^`]+)`/g)].map((x) => x[1] as string) : [];
  });

const frontmatterValue = (text: string, key: string): string | undefined =>
  new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(text.split('\n---')[0] as string)?.[1]?.trim();

describe('docs/CLAUDE-SETUP.md claims', () => {
  it('settings.json allows Bash and denies the credentials file, .env files and the two dangerous commands', () => {
    expect(settings.permissions.allow).toContain('Bash(*)');
    const deny = settings.permissions.deny.join('\n');
    expect(deny).toContain('war/WEB-INF/user.properties');
    expect(deny).toContain('.env');
    expect(deny).toContain('rm -rf /*');
    expect(deny).toMatch(/curl.*sh/);
  });

  it('every hook in the table exists, is executable code, and is registered for the stated event', () => {
    const hooks = firstCells(/\.claude\/hooks\//);
    expect(hooks.length).toBeGreaterThanOrEqual(4);
    const pre = (settings.hooks.PreToolUse ?? []).flatMap((h) => h.hooks.map((x) => x.command)).join('\n');
    const stop = (settings.hooks.Stop ?? []).flatMap((h) => h.hooks.map((x) => x.command)).join('\n');
    for (const h of hooks) {
      expect(existsSync(resolve(root, h)), h).toBe(true);
      const name = h.split('/').pop() as string;
      const row = doc.split('\n').find((l) => l.includes(`\`${h}\``)) as string;
      const event = /\| `(PreToolUse|Stop)`/.exec(row)?.[1];
      expect(event, `event of ${name}`).toBeDefined();
      expect(event === 'Stop' ? stop : pre, `${name} registered for ${String(event)}`).toContain(name);
    }
  });

  it('PreToolUse hooks are matched on Bash', () => {
    for (const h of settings.hooks.PreToolUse ?? []) expect(h.matcher).toBe('Bash');
  });

  it('the push-match helper and the wait-loops rule the hooks table points at exist', () => {
    expect(doc).toContain('push-match.mjs');
    expect(existsSync(resolve(root, '.claude/hooks/push-match.mjs'))).toBe(true);
    expect(doc).toContain('.claude/rules/wait-loops.md');
    expect(existsSync(resolve(root, '.claude/rules/wait-loops.md'))).toBe(true);
  });

  it('the agents table lists exactly the agent files, with the models it states', () => {
    const files = readdirSync(resolve(root, '.claude/agents')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
    const rows = doc.split('\n').filter((l) => /^\| `[a-z0-9-]+` \| (opus|sonnet|see file) \|/.test(l));
    const listed = rows.map((l) => /^\| `([^`]+)`/.exec(l)?.[1] as string);
    expect(listed.sort()).toEqual([...files].sort());
    for (const row of rows) {
      const [, name = '', model = ''] = /^\| `([^`]+)` \| (\S+(?: file)?) \|/.exec(row) ?? [];
      if (model === 'see file') continue;
      expect(frontmatterValue(read(`.claude/agents/${name}.md`), 'model'), name).toBe(model);
    }
  });

  it('the skills table names only skills that exist, and add-character is user-only', () => {
    const dirs = new Set(readdirSync(resolve(root, '.claude/skills')));
    const names = firstCells(/^`\//).map((c) => c.replace(/^\//, ''));
    expect(names.length).toBeGreaterThanOrEqual(10);
    for (const n of names) expect(dirs.has(n), n).toBe(true);
    expect(read('.claude/skills/add-character/SKILL.md')).toMatch(/^disable-model-invocation: true$/m);
    expect(doc).toContain('user-only for add-character');
  });

  it('the full-review workflow exists and takes the base and only args', () => {
    const js = read('.claude/workflows/full-review.js');
    expect(doc).toContain('.claude/workflows/full-review.js');
    expect(js).toMatch(/\bbase\b/);
    expect(js).toMatch(/\bonly\b/);
    expect(js).toMatch(/main/);
  });

  it('the pinned test file and the commands it mentions exist', () => {
    expect(existsSync(resolve(root, 'tests/repo/claude-setup.test.ts'))).toBe(true);
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;
    for (const s of ['sim:match', 'balance:compare', 'balance:record', 'pc:probe']) expect(scripts[s], s).toBeDefined();
  });
});
