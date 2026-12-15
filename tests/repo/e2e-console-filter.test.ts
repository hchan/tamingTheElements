import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isCollectedConsoleMessage } from '../e2e/parity/console-filter';

const e2eDir = resolve(import.meta.dirname, '../e2e');

// A spec that collects browser console messages must use parity/console-filter, which ignores environment noise such as
// net::ERR_NETWORK_CHANGED (fx-hurl-hoof-visibility went red on it). Specs that still register a raw collector are listed
// here (names relative to tests/e2e). Emptied 2026-12-15 (all 15 migrated). A listed file that already imports the filter is a
// stale entry and fails, so the list can only shrink; a new offender must import the filter instead of joining it.
const ALLOWLIST: ReadonlySet<string> = new Set<string>([]);

const LISTENER = /\.on\(\s*['"]console['"]/;
const FILTER_IMPORT = /\bfrom\s+['"][^'"]*parity\/console-filter(?:\.[jt]s)?['"]|\bfrom\s+['"]\.\/console-filter(?:\.[jt]s)?['"]/;

/** True when the spec registers a console listener but does not import the console filter. */
function lacksConsoleFilter(text: string): boolean {
  return LISTENER.test(text) && !FILTER_IMPORT.test(text);
}

function specs(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? specs(join(dir, e.name)) : e.name.endsWith('.spec.ts') ? [join(dir, e.name)] : [],
  );
}

describe('lacksConsoleFilter', () => {
  it('flags a raw collector', () => {
    expect(lacksConsoleFilter("page.on('console', (m) => logs.push(m.text()));")).toBe(true);
  });
  it('passes a spec that imports the filter', () => {
    const src = "import { isCollectedConsoleMessage } from './parity/console-filter';\npage.on('console', (m) => m);";
    expect(lacksConsoleFilter(src)).toBe(false);
  });
  it('passes a spec with no console listener', () => {
    expect(lacksConsoleFilter("page.on('pageerror', () => {});")).toBe(false);
  });
});

describe('e2e specs use the console filter', () => {
  it('every spec with a console listener imports parity/console-filter unless allowlisted', () => {
    const offenders = specs(e2eDir)
      .map((f) => ({ name: relative(e2eDir, f), text: readFileSync(f, 'utf8') }))
      .filter((s) => lacksConsoleFilter(s.text) && !ALLOWLIST.has(s.name))
      .map((s) => s.name);
    expect(offenders, 'import isCollectedConsoleMessage from parity/console-filter').toEqual([]);
  });
});

describe('allowlist ratchet', () => {
  it('has no stale entries (an allowlisted spec that already imports the filter)', () => {
    const stale = specs(e2eDir)
      .map((f) => ({ name: relative(e2eDir, f), text: readFileSync(f, 'utf8') }))
      .filter((s) => ALLOWLIST.has(s.name) && !lacksConsoleFilter(s.text))
      .map((s) => s.name);
    expect(stale, 'remove these from ALLOWLIST').toEqual([]);
  });
});

describe('e2e console-error filter', () => {
  it('drops net::ERR_NETWORK_CHANGED failed-resource errors', () => {
    expect(isCollectedConsoleMessage('error', 'Failed to load resource: net::ERR_NETWORK_CHANGED')).toBe(false);
  });
  it('keeps other failed-resource errors and real console errors', () => {
    expect(isCollectedConsoleMessage('error', 'Failed to load resource: net::ERR_CONNECTION_REFUSED')).toBe(true);
    expect(isCollectedConsoleMessage('error', 'Failed to load resource: the server responded with a status of 404 (Not Found)')).toBe(true);
    expect(isCollectedConsoleMessage('error', 'TypeError: x is not defined')).toBe(true);
    expect(isCollectedConsoleMessage('log', 'hello')).toBe(false);
    expect(isCollectedConsoleMessage('warning', 'Texture has no frame')).toBe(true);
  });
  it('collectErrors uses the filter', () => {
    const src = readFileSync(new URL('../e2e/parity/helpers.ts', import.meta.url), 'utf8');
    expect(src).toContain('isCollectedConsoleMessage(m.type(), m.text())');
  });
});
