import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const claude = resolve(root, '.claude');
const doc = readFileSync(resolve(root, 'docs/CLAUDE-SETUP.md'), 'utf8');

const section = (title: string): string => {
  const m = new RegExp(`^## ${title}[^\\n]*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm').exec(doc);
  return m?.[1] ?? '';
};
const firstCells = (s: string): string[] =>
  s.split('\n').filter((l) => l.startsWith('| `')).map((l) => (/^\| (.*?) \|/.exec(l)?.[1] ?? ''));
const ticks = (s: string): string[] => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1] as string);

describe('docs/CLAUDE-SETUP.md claims match .claude/', () => {
  it('every .claude/ path it names exists', () => {
    const paths = new Set<string>();
    for (const t of ticks(doc)) {
      const m = /^(\.claude\/[\w./-]+)/.exec(t);
      if (m && m[1] !== '.claude/agent-pool.on') paths.add((m[1] as string).replace(/[./]+$/, ''));
    }
    expect(paths.size).toBeGreaterThan(5);
    expect([...paths].filter((p) => !existsSync(resolve(root, p)))).toEqual([]);
  });

  it('agent table lists exactly the agent files', () => {
    const listed = firstCells(section('Agents')).flatMap(ticks).sort();
    const files = readdirSync(resolve(claude, 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).sort();
    expect(listed).toEqual(files);
  });

  it('skill table lists exactly the skill folders', () => {
    const listed = firstCells(section('Skills')).flatMap(ticks).map((s) => s.replace(/^\//, '')).sort();
    const dirs = readdirSync(resolve(claude, 'skills'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    expect(listed).toEqual(dirs);
  });

  it('hook table matches the hooks wired in settings.json', () => {
    const settings = JSON.parse(readFileSync(resolve(claude, 'settings.json'), 'utf8')) as {
      hooks: Record<string, { hooks: { command: string }[] }[]>;
    };
    const wired = Object.values(settings.hooks)
      .flatMap((g) => g.flatMap((x) => x.hooks.map((h) => h.command.replace('$CLAUDE_PROJECT_DIR/', ''))))
      .sort();
    expect(firstCells(section('Settings and hooks')).flatMap(ticks).sort()).toEqual(wired);
  });

  it('rule files it names exist', () => {
    const rules = ticks(doc).filter((t) => t.startsWith('.claude/rules/'));
    expect(rules.filter((r) => !existsSync(resolve(root, r)))).toEqual([]);
  });
});
