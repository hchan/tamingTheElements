// Run only by tests/repo/dom-timer-guard.test.ts: two files in name order in one reused worker, with the `dom`
// project's setup files, so a timer left by the first fires while the second runs.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import root from '../../../vitest.config';

const projects = (root.test?.projects ?? []) as { test?: { name?: unknown; setupFiles?: string | string[] } }[];
const dom = projects.find((p) => p.test?.name === 'dom');

class ByName extends BaseSequencer {
  override sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    return Promise.resolve([...files].sort((a, b) => a.moduleId.localeCompare(b.moduleId)));
  }
}

export default defineConfig({
  test: {
    root: fileURLToPath(new URL('../../..', import.meta.url)),
    include: ['tests/fixtures/dom-timers/*.fixture.ts'],
    setupFiles: [dom?.test?.setupFiles ?? []].flat(),
    environment: 'happy-dom',
    isolate: false,
    maxWorkers: 1,
    fileParallelism: false,
    sequence: { sequencer: ByName },
  },
});
