import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CtlError, UsageError, parseReply } from '../../tools/gpu-queue/client';
import { run } from '../../tools/gpu-queue/jobs';
import { loadRefSources } from '../../tools/gpu-queue/remove-refs';

const sink = { write: (): boolean => true } as unknown as NodeJS.WritableStream;
// TTE_SSH points at a missing binary: an old build that ignores the bad args can never reach a real host.
const env = { TTE_REMOTE: 'nohost', TTE_SSH: '/nonexistent/ssh', TTE_JOBS_TOKEN: 'x', TTE_JOBS_POLL_MS: '1' };
const go = (args: string[]): Promise<number> => run(args, env, process.cwd(), sink, sink);

describe('gpu-queue TS hardening', () => {
  it('loadRefSources throws (78) when a source exists but cannot be read', () => {
    mkdirSync('.scratch', { recursive: true });
    const gate = resolve(mkdtempSync(join('.scratch', 'gth-')));
    mkdirSync(join(gate, 'pc-gate-status.json'));
    const fn = (): unknown => loadRefSources(process.cwd(), { TTE_GATE_DIR: gate });
    expect(fn).toThrow(CtlError);
    expect(fn).toThrow(/pc-gate-status\.json/);
  });
  it('a missing source is still no references', () => {
    const gate = resolve(mkdtempSync(join('.scratch', 'gth-')));
    expect(() => loadRefSources(process.cwd(), { TTE_GATE_DIR: gate })).not.toThrow();
  });
  it('extra positionals and irrelevant flags are a usage error', async () => {
    await expect(go(['cancel', 'idA', 'idB'])).rejects.toThrow(/unexpected argument "idB"/);
    await expect(go(['cancel', 'idA', 'idB'])).rejects.toBeInstanceOf(UsageError);
    await expect(go(['remove', 'idA', 'typo'])).rejects.toThrow(/unexpected argument/);
    await expect(go(['list', '--yes'])).rejects.toThrow(/does not apply/);
    await expect(go(['status', 'extra'])).rejects.toThrow(/unexpected argument/);
  });
  it('parseReply turns a malformed line into a CtlError with the unreachable code', () => {
    const raw = { code: 0, stdout: Buffer.from('{bad\n'), stderr: '' } as never;
    expect(() => parseReply(raw)).toThrow(CtlError);
    try {
      parseReply(raw);
    } catch (e) {
      expect((e as CtlError).code).toBe(94);
    }
  });
});
