import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkMenuIsPhaserFree, checkNoTestHook, chunkName, staleDistWarning, staticImports } from '../../tools/ci/size-check';

describe('size-check', () => {
  it('strips content hashes, including hashes that contain dashes', () => {
    expect(chunkName('assets/index-BRhiXssy.js')).toBe('index');
    expect(chunkName('assets/phaser-config-CcWld0us.js')).toBe('phaser-config');
    expect(chunkName('assets/index-qa-ONtr7.css')).toBe('index.css');
    expect(chunkName('assets/logo.png')).toBe('logo.png');
  });

  it('finds static but not dynamic imports', () => {
    expect(staticImports('import{a}from"./x-12345678.js";import"./y.js";await import(`./z.js`);')).toEqual(['./x-12345678.js', './y.js']);
  });

  it('flags a phaser preload and a static phaser import from the entry', () => {
    const root = join(homedir(), 'claudetmp');
    mkdirSync(root, { recursive: true });
    const dist = mkdtempSync(join(root, 'size-check-'));
    mkdirSync(join(dist, 'assets'));
    writeFileSync(join(dist, 'index.html'), '<script type="module" src="/assets/index-AAAAAAAA.js"></script>');
    writeFileSync(join(dist, 'assets/index-AAAAAAAA.js'), 'import"./helper-BBBBBBBB.js";await import(`./phaser-CCCCCCCC.js`);');
    writeFileSync(join(dist, 'assets/helper-BBBBBBBB.js'), 'export{};');
    expect(checkMenuIsPhaserFree(dist)).toEqual([]);
    writeFileSync(join(dist, 'assets/helper-BBBBBBBB.js'), 'import{x}from"./phaser-CCCCCCCC.js";');
    expect(checkMenuIsPhaserFree(dist)[0]).toContain('statically imports the phaser chunk');
    writeFileSync(join(dist, 'index.html'), '<script type="module" src="/assets/index-AAAAAAAA.js"></script><link rel="modulepreload" href="/assets/phaser-CCCCCCCC.js">');
    expect(checkMenuIsPhaserFree(dist).join('\n')).toContain('preloads the phaser chunk');
    // The sim chunk is lazy too: neither a static import from the entry graph nor a preload in index.html is allowed.
    writeFileSync(join(dist, 'index.html'), '<script type="module" src="/assets/index-AAAAAAAA.js"></script>');
    writeFileSync(join(dist, 'assets/helper-BBBBBBBB.js'), 'import{x}from"./sim-DDDDDDDD.js";');
    expect(checkMenuIsPhaserFree(dist)[0]).toContain('statically imports the sim chunk');
    writeFileSync(join(dist, 'index.html'), '<script type="module" src="/assets/index-AAAAAAAA.js"></script><link rel="modulepreload" href="/assets/sim-DDDDDDDD.js">');
    expect(checkMenuIsPhaserFree(dist).join('\n')).toContain('references the sim chunk');
  });
});

describe('checkNoTestHook', () => {
  const dist = (js: string): string => {
    const root = join(homedir(), 'claudetmp');
    mkdirSync(root, { recursive: true });
    const dir = mkdtempSync(join(root, 'nohook-'));
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'index.html'), '<html></html>');
    writeFileSync(join(dir, 'assets', 'index-AAAAAAAA.js'), js);
    return dir;
  };
  it('passes a clean bundle and flags one containing the hook', () => {
    expect(checkNoTestHook(dist('console.log(1)'))).toEqual([]);
    expect(checkNoTestHook(dist('window.__TTE__={}'))[0]).toContain('__TTE__');
  });
});

describe('staleDistWarning', () => {
  it('warns only when src/ has a file newer than dist/index.html', () => {
    const root = join(homedir(), 'claudetmp');
    mkdirSync(root, { recursive: true });
    const base = mkdtempSync(join(root, 'stale-'));
    const dist = join(base, 'dist');
    const src = join(base, 'src', 'nested');
    mkdirSync(dist);
    mkdirSync(src, { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<html></html>');
    writeFileSync(join(src, 'a.ts'), 'export {};');
    utimesSync(join(dist, 'index.html'), 2000, 2000);
    utimesSync(join(src, 'a.ts'), 1000, 1000);
    expect(staleDistWarning(dist, join(base, 'src'))).toBeUndefined();
    utimesSync(join(src, 'a.ts'), 3000, 3000);
    expect(staleDistWarning(dist, join(base, 'src'))).toContain('older than src/');
  });
});
