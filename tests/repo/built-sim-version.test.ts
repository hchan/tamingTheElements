import { describe, expect, it } from 'vitest';
import { SIM_VERSION } from '../../src/core/version';
import { readDeployedSim, SIM_VERSION_FILE } from '../../src/game/app/online-stale-build';
import config, { simVersionFile } from '../../vite.config';

/** The files the plugin writes into a build. */
function emitted(): Array<{ fileName?: string; source?: unknown }> {
  const files: Array<{ fileName?: string; source?: unknown }> = [];
  const hook = simVersionFile().generateBundle as unknown as (this: { emitFile: (f: { fileName?: string; source?: unknown }) => void }) => void;
  hook.call({ emitFile: (f) => { files.push(f); } });
  return files;
}

describe('a build publishes its sim version', () => {
  it('under the name the game asks for, in the form it reads', async () => {
    expect(config.plugins?.map((p) => (p as { name?: string }).name)).toContain('tte-sim-version-file');
    const [file] = emitted();
    expect(file?.fileName).toBe(SIM_VERSION_FILE);
    await expect(readDeployedSim(() => Promise.resolve(new Response(String(file?.source))), '/')).resolves.toBe(SIM_VERSION);
  });
});
