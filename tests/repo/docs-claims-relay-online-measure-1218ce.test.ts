import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as root } from './helpers/repo-root';

// Pins docs/RELAY-PACKAGE.md and docs/ONLINE-MEASURE.md against src/core/relay, packages/relay and the measure harness.
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const pkgJson = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
const relayPkg = JSON.parse(read('packages/relay/package.json')) as {
  name: string;
  version: string;
  exports: Record<string, unknown>;
  dependencies?: unknown;
};

describe('docs/RELAY-PACKAGE.md claims', () => {
  const doc = read('docs/RELAY-PACKAGE.md');
  const constants = read('src/core/relay/constants.ts');
  const constant = (name: string): string | undefined => new RegExp(`export const ${name} = ([\\d_]+);`).exec(constants)?.[1]?.replace(/_/g, '');

  it('the package is named as documented and exposes the three entrypoints', () => {
    expect(doc).toContain(relayPkg.name);
    expect(Object.keys(relayPkg.exports)).toEqual(expect.arrayContaining(['.', './testing', './conformance']));
    for (const e of ['@tamingtheelements/relay/testing', '@tamingtheelements/relay/conformance']) expect(doc).toContain(e);
  });

  it('the package has no dependencies, as stated', () => {
    expect(doc).toContain('has no dependencies');
    expect(relayPkg.dependencies).toBeUndefined();
  });

  it('the package version is at least the documented 1.1.0', () => {
    expect(doc).toContain('**1.1.0**');
    const [maj, min] = relayPkg.version.split('.').map(Number) as [number, number];
    expect(maj > 1 || (maj === 1 && min >= 1)).toBe(true);
  });

  it('documented constants hold their documented values', () => {
    expect(constant('PROTOCOL_VERSION')).toBe('3');
    expect(constant('MAX_QUEUE')).toBe('2000');
    expect(constant('REORDER_LEAD_MAX')).toBe('512');
    expect(constant('RESTING_CLOSE_MS')).toBe('60000');
    expect(constant('DEFAULT_BATCH_EVERY')).toBe('1');
    expect(constant('MAX_BATCH_FRAME')).toBe('305');
    for (const c of ['MAX_QUEUE', 'REORDER_LEAD_MAX', 'RESTING_CLOSE_MS', 'DEFAULT_BATCH_EVERY', 'MAX_BATCH_FRAME']) expect(doc).toContain(c);
  });

  it('the main entrypoint exports the names the doc lists', () => {
    const index = read('src/core/relay/index.ts');
    expect(index).toMatch(/export \{ RelayCore \}/);
    expect(index).toMatch(/decodeText, encodeText/);
    expect(index).toMatch(/ReorderBuffer/);
    for (const t of ['Store', 'Sender', 'RelayCtx']) expect(index).toContain(t);
    for (const n of ['decodeFrame', 'encodeFrame', 'closeCodeFor']) expect(read('src/core/relay/codec.ts') + constants).toContain(`function ${n}`.replace('function closeCodeFor', 'closeCodeFor'));
    for (const n of ['handle', 'handleClose', 'sweep']) expect(read('src/core/relay/core.ts') + read('src/core/relay/core-session.ts')).toMatch(new RegExp(`async ${n}\\(`));
  });

  it('the testing and conformance entrypoints export the documented names', () => {
    const testing = read('src/core/relay/testing.ts');
    for (const n of ['InMemoryStore', 'LoopbackSender', 'createLoopbackConformance']) expect(testing).toContain(n);
    const conf = read('src/core/relay/conformance.ts');
    for (const n of ['runAll', 'runConformance', 'conformanceCases']) expect(conf).toContain(n);
    expect(read('src/core/relay/conformance-kit.ts')).toContain('goldenFrames');
  });

  it('the conformance id groups it lists all have cases', () => {
    const cases = ['conformance-cases.ts', 'conformance-chat.ts'].map((f) => read(`src/core/relay/${f}`)).join('\n');
    for (const g of ['wire.golden.', 'wire.text.', 'hello.', 'version.', 'malformed.', 'queue.', 'room.', 'batch.', 'setup.', 'pause.', 'hash.', 'desync.', 'result.', 'resume.', 'resting.']) {
      expect(doc, g).toContain(g);
      expect(cases.includes(`'${g}`) || cases.includes(`\`${g}`), g).toBe(true);
    }
  });

  it('the CLI flags it documents are read by the conformance runner', () => {
    const run = read('tools/relay-conformance/run.ts');
    for (const f of ['--advisory-close', '--no-binary', '--strict-text', '--retry-ordering', '--only']) {
      expect(doc, f).toContain(f);
      expect(run, f).toContain(f);
    }
    expect(run).toContain('TTE_RELAY_URL');
    expect(pkgJson.scripts['relay:conformance']).toContain('tools/relay-conformance/run.ts');
  });

  it('the build script, drift tests and package guards it names exist', () => {
    for (const p of [
      'tools/relay-package/build.mjs',
      'tests/repo/relay-package.test.ts',
      'tests/repo/relay-text-codec-drift.test.ts',
      'tests/repo/relay-text-codec-node.test.ts',
      'tests/repo/room-code-rules-drift.test.ts',
      'src/core/relay/conformance.test.ts',
      'src/core/relay/text-codec.ts',
      'src/core/relay/rooms-rules.ts',
      'src/game/net/ws/text-codec.ts',
      'src/game/net/ws/reorder.ts',
      'src/game/net/relay.ts',
    ]) {
      expect(doc, p).toContain(p);
      expect(existsSync(resolve(root, p)), p).toBe(true);
    }
  });

  it('the relay is the only src/core directory exempt from the no-async rule', () => {
    expect(doc).toContain('exempt from the "no async/await" lint rule only');
    expect(read('eslint.config.js')).toContain('src/core/relay');
  });

  it('the distribution rule says release tags are relay-v<version> and dist is gitignored', () => {
    expect(doc).toContain('relay-v<version>');
    expect(read('.gitignore')).toMatch(/dist/);
  });
});

describe('docs/ONLINE-MEASURE.md claims', () => {
  const doc = read('docs/ONLINE-MEASURE.md');
  const harness = read('src/testing/net/online-measure.ts');
  const cli = read('tools/online-measure.ts');

  it('the script, code and test paths it names exist', () => {
    for (const p of ['src/testing/net/online-measure.ts', 'tools/online-measure.ts', 'src/testing/net/online-measure.test.ts', 'ONLINE-PROTOCOL.md']) {
      expect(doc, p).toContain(p);
    }
    expect(doc).toContain('`src/testing/net/batch-every.test.ts`');
    for (const p of ['src/testing/net/online-measure.ts', 'tools/online-measure.ts', 'src/testing/net/online-measure.test.ts', 'src/testing/net/batch-every.test.ts', 'docs/ONLINE-PROTOCOL.md']) {
      expect(existsSync(resolve(root, p)), p).toBe(true);
    }
  });

  it('pnpm online:measure runs tsx with tsconfig.app.json, as stated', () => {
    expect(doc).toContain('tsx --tsconfig tsconfig.app.json');
    expect(pkgJson.scripts['online:measure']).toMatch(/tsx --tsconfig tsconfig\.app\.json tools\/online-measure\.ts/);
  });

  it('the link presets are ideal, typical and bad with the documented numbers', () => {
    expect(harness).toMatch(/ideal: \{ latencyMs: 0, jitterMs: 0, dupPct: 0, reorderPct: 0, lossPct: 0 \}/);
    expect(harness).toMatch(/typical: \{ latencyMs: 100, jitterMs: 20,/);
    expect(harness).toMatch(/bad: \{ latencyMs: 120, jitterMs: 60, dupPct: 2, reorderPct: 5,/);
    expect(doc).toContain('`typical` (100 ms, 20 ms jitter)');
    expect(doc).toContain('`bad` (120 ms, 60 ms jitter, 2% dup, 5% reorder)');
  });

  it('every CLI flag in the usage block is parsed by the tool', () => {
    const usage = /```\npnpm online:measure([\s\S]*?)```/.exec(doc)?.[1] as string;
    const flags = [...usage.matchAll(/--[a-z-]+/g)].map((m) => m[0]);
    expect(flags.length).toBeGreaterThan(8);
    for (const f of flags) expect(cli, f).toMatch(new RegExp(`['\\s]${f.slice(2)}'?: \\{ type:`));
    expect(cli).toMatch(/process\.exitCode/);
    expect(existsSync(resolve(root, 'src/testing/net/batch-every.test.ts'))).toBe(true);
  });

  it('batchEvery defaults to 1 in both the harness and the lockstep session options', () => {
    expect(doc).toContain('`LockstepOptions.batchEvery` (default 1');
    expect(harness).toMatch(/batchEvery = o\.batchEvery \?\? 1/);
  });
});
