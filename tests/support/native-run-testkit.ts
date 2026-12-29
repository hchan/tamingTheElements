import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deserialize } from 'node:v8';

/**
 * Calls an exported function in a plain Node process (the tsx loader, as `pnpm sim:*` runs the tools) and returns its result by
 * structured clone, so Maps, NaN and undefined come through. A long run of matches takes about half as long there as under
 * vitest, which reads every import through its own getters. Arguments must be JSON values.
 */
export function nativeRun<T>(module: string, fn: string, ...args: unknown[]): Promise<T> {
  const target = JSON.stringify(pathToFileURL(resolve(module)).href);
  const code = `const [m, v8] = await Promise.all([import(${target}), import('node:v8')]);
process.stdout.write(v8.serialize(m[${JSON.stringify(fn)}](...${JSON.stringify(args)})));`;
  return new Promise((done, fail) => {
    execFile(
      process.execPath,
      ['--import', resolve('node_modules/tsx/dist/loader.mjs'), '--input-type=module', '-e', code],
      { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024, timeout: 600_000 },
      (error, stdout, stderr) => {
        if (error) fail(new Error(`${fn} in plain Node failed: ${error.message}\n${stderr.toString()}`));
        else done(deserialize(stdout) as T);
      },
    );
  });
}
