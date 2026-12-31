import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../../vite.config';

const root = resolve(import.meta.dirname, '../..');

describe('third-party licence notices ship with the build', () => {
  it('vite.config.ts writes the bundled dependencies\' licences to a visible file', () => {
    expect(config.build?.license).toEqual({ fileName: 'third-party-licenses.md' });
  });
});

describe('code bundled inside a dependency keeps its notice', () => {
  it('the build emits eventemitter3\'s full licence text from the installed package', () => {
    const plugin = (config.plugins as { name: string; generateBundle?: unknown }[]).find(
      (p) => p.name === 'tte-embedded-licenses-file',
    );
    const files: { fileName: string; source: string }[] = [];
    (plugin?.generateBundle as ((this: unknown) => void) | undefined)?.call({
      emitFile: (f: { fileName: string; source: string }) => files.push(f),
    });
    const installed = resolve(realpathSync(resolve(root, 'node_modules/phaser')), '../eventemitter3/LICENSE');
    expect(files.map((f) => f.fileName)).toEqual(['third-party-licenses-embedded.md']);
    expect(files[0]?.source).toContain(readFileSync(installed, 'utf8'));
    expect(readFileSync(resolve(root, 'LICENSE'), 'utf8')).toContain('eventemitter3 (MIT');
  });
});
