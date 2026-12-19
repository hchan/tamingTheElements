import { resolve } from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const eslint = new ESLint({ cwd: root, overrideConfigFile: resolve(root, 'eslint.config.js'), ignore: false });

async function lintAs(path: string, code: string): Promise<string[]> {
  const [r] = await eslint.lintText(code, { filePath: resolve(root, path) });
  return (r?.messages ?? []).filter((m) => m.ruleId?.startsWith('no-restricted')).map((m) => m.message);
}

describe('core ban scoping audit 1218ac', () => {
  it('bans toExponential and the locale case helpers in src/core', async () => {
    for (const name of ['toExponential', 'toLocaleUpperCase', 'toLocaleLowerCase']) {
      const msgs = await lintAs('src/core/sim/step.ts', `export const f = (v: number): string => v.${name}();`);
      expect(msgs, name).toContainEqual(`${name} is banned in src/core (no locale or formatting in logic).`);
    }
  });

  it('lifts only the async bans under src/core/relay', async () => {
    const asyncCode = 'export async function f(p: Promise<number>): Promise<number> { return await p; }';
    expect(await lintAs('src/core/relay/chat-rules.ts', asyncCode)).toEqual([]);
    expect(await lintAs('src/core/sim/step.ts', asyncCode)).toContainEqual(expect.stringContaining('await is banned'));
  });

  it('keeps determinism bans on in src/core/relay', async () => {
    const msgs = await lintAs('src/core/relay/chat-rules.ts', 'export const f = (): number => Date.now() + Math.random();');
    expect(msgs).toContainEqual(expect.stringContaining('Date.now is banned in src/core (determinism).'));
    expect(msgs).toContainEqual(expect.stringContaining('Math.random is banned in src/core (determinism).'));
  });

  it('does not apply the core bans outside src/core', async () => {
    expect(await lintAs('src/game/misc-5-mutation-probes.test.ts', 'export const f = (): number => Date.now() + Math.random();')).toEqual([]);
  });
});
