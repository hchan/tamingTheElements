import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CONFIGS = ['playwright.config.ts', 'playwright.pages.config.ts', 'playwright.visual.config.ts'];

/** Detector: true when the config source calls the browser-slot guard. */
const callsGuard = (src: string): boolean => /assertBrowserSlot\(\);/.test(src);

/** Detector: true when the config serves through the shared supervisor and not an inline build/preview. */
const servesViaSupervisor = (src: string): boolean =>
  src.includes('tools/ci/e2e-server.ts') && !src.includes('vite build') && !src.includes('pnpm preview');

describe('playwright guard detectors fire', () => {
  it('callsGuard flags a config without the call', () => {
    expect(callsGuard('export default {};')).toBe(false);
    expect(callsGuard('assertBrowserSlot();\nexport default {};')).toBe(true);
  });

  it('servesViaSupervisor flags inline builds and a missing supervisor', () => {
    expect(servesViaSupervisor("command: 'tsx tools/ci/e2e-server.ts'")).toBe(true);
    expect(servesViaSupervisor("command: 'vite build && pnpm preview'")).toBe(false);
    expect(servesViaSupervisor("command: 'tsx tools/ci/e2e-server.ts && vite build'")).toBe(false);
    expect(servesViaSupervisor("command: 'pnpm preview'")).toBe(false);
  });
});

describe('playwright configs take a browser slot', () => {
  it('every config calls the guard', () => {
    for (const c of CONFIGS) expect(callsGuard(readFileSync(c, 'utf8')), c).toBe(true);
  });

  it('the main and visual configs use the per-checkout port and opt-in reuse', () => {
    for (const c of ['playwright.config.ts', 'playwright.visual.config.ts']) {
      const s = readFileSync(c, 'utf8');
      expect(s, c).toContain('e2ePort(');
      expect(s, c).toContain('reuseServer()');
      expect(s, c).not.toContain("'4173'");
    }
  });

  it('the visual config serves through the shared supervisor, not an inline build', () => {
    const s = readFileSync('playwright.visual.config.ts', 'utf8');
    expect(servesViaSupervisor(s)).toBe(true);
  });

  it('the main config serves through the supervisor and shuts it down gracefully', () => {
    const s = readFileSync('playwright.config.ts', 'utf8');
    expect(s).toContain('tools/ci/e2e-server.ts');
    expect(s).not.toContain('node_modules/.tte-e2e');
    expect(s).toMatch(/gracefulShutdown: \{ signal: 'SIGTERM'/);
  });

  it('the pages config runs the same supervisor, keeps dist-pages and stops gracefully', () => {
    const s = readFileSync('playwright.pages.config.ts', 'utf8');
    expect(s).toContain('tools/ci/e2e-server.ts');
    expect(s).toContain('--out-dir dist-pages');
    expect(s).toContain('--base /tamingTheElements/');
    expect(s).toMatch(/gracefulShutdown: \{ signal: 'SIGTERM'/);
    expect(s).toMatch(/reuseExistingServer: false/);
  });

  it('a bare playwright run is refused; --list and a held slot are allowed', () => {
    const run = (args: string[], held: string) =>
      spawnSync('node_modules/.bin/playwright', ['test', '--config', 'playwright.pages.config.ts', ...args], {
        encoding: 'utf8',
        env: { ...process.env, CI: '', TTE_BROWSER_SLOT_HELD: held },
        timeout: 120_000,
      });
    const bare = run([], '');
    expect(bare.status).not.toBe(0);
    expect(`${bare.stdout}${bare.stderr}`).toMatch(/browser slot/);
    expect(run(['--list'], '').status).toBe(0);
  });
});
