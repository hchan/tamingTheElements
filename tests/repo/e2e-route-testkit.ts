import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Deps, Io, Parsed } from '../../tools/ci/e2e-route';
import { parseArgs } from '../../tools/ci/e2e-route';
import type { PcView } from '../../tools/ci/pc-decide';
import type { Remote } from '../../tools/ci/pc-remote';

export const FAKE = resolve('tests/repo/fixtures/fake-ssh.sh');
export const P = (...a: string[]): Parsed => parseArgs(a);
export const sink = (): { write(c: Buffer | string): void; text(): string } => {
  const chunks: string[] = [];
  return { write: (c) => void chunks.push(c.toString()), text: () => chunks.join('') };
};

// The fake plan sha is not the worktree HEAD; a green run of another sha is exit 99, so fakes report HEAD's tree (same tree = not a mismatch).
const headTree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim();
export const makeDeps = (remote: Remote, body: string, out = sink(), err = sink()): Deps => ({
  remote,
  plan: () => ({ sha: 'abcdef0123456789', bytes: 0 }),
  count: () => 3,
  treeOf: () => headTree,
  render: () => ({
    jobSh: `#!/bin/bash\necho $$ > pid\nmkdir -p out\n${body}\n`,
    startSh: '#!/bin/bash\ncd "$(dirname "$0")"\nset -m\nbash job.sh >/dev/null 2>&1 </dev/null &\n',
  }),
  out,
  err,
  follow: { caffeinate: false, backoffMs: 20 },
});
/** A green job whose fetched status.json carries no sha (an old job script, or a lost record): the router exits 99 on it. */
export const okNoShaBody = `echo hello > out/output.log\necho '{"stats":{"expected":2,"unexpected":0,"flaky":0,"skipped":0,"duration":1500},"suites":[]}' > out/results.json\necho '{"state":"done","rc":0,"result":"ok","queueSec":4}' > status.json`;
/** A green job as a real PC job now writes it: status.json carries the tested sha, delivered next to out/ as the fetch does. */
export const okBody = `${okNoShaBody}\necho '{"state":"done","rc":0,"result":"ok","queueSec":4,"sha":"abcdef0123456789","shaReason":""}' > out/status.json`;
export const okShaBody = okBody;

export const UP: PcView = { state: 'up', lanes: { short: 'idle', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false };
export const BUSY: PcView = { state: 'busy', why: 'load', lanes: { short: 'busy', full: 'busy', unit: 'idle' }, gpuJobs: 0, young: false };
export const DOWN: PcView = { state: 'down', why: 'unreachable' };
export interface Fake extends Io {
  views: PcView[];
  noted: number[];
  macRuns: string[];
  slept: number[];
  load: number;
  macExit: number[];
}
export const fakeIo = (views: PcView[], macExit: number[] = [0]): Fake => {
  const f: Fake = {
    views: [...views],
    noted: [],
    macRuns: [],
    slept: [],
    load: 1,
    macExit: [...macExit],
    probe: () => Promise.resolve(f.views.length > 1 ? (f.views.shift() as PcView) : (f.views[0] as PcView)),
    noteExit: (c) => void f.noted.push(c),
    macLoad: () => f.load,
    sleep: (sec) => {
      f.slept.push(sec);
      return Promise.resolve();
    },
    local: (_p, reason) => {
      f.macRuns.push(reason);
      return Promise.resolve(f.macExit.shift() ?? 0);
    },
  };
  return f;
};
export const failBody = (rc: number): string => `echo x > out/output.log\necho '{"state":"done","rc":${String(rc)},"result":"fail"}' > status.json\nexit ${String(rc)}`;
export const ranOn = (e: ReturnType<typeof sink>): string => /e2e ran on: (.*)/.exec(e.text())?.[1] ?? '';

export function readdirIds(root: string): string[] {
  return readdirSync(join(root, 'home', 'tte-offload', 'jobs'));
}
