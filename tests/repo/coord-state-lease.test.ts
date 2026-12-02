import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };
import { afterEach, describe, expect, it } from 'vitest';
import { COORD_LEASE, COORD_LEASE_TTL_MS, readCoord, writeCoord } from '../../tools/ci/coord-state';
import { acquireLease, releaseLease } from '../../tools/ci/lease';

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
const tmp = (): string => { const d = mkdtempSync(join(scratchRoot(), 'tte-coordlease-')); dirs.push(d); return join(d, 'coord'); };
const locks = (d: string): string => join(dirname(d), 'locks');

describe('writeCoord lease', () => {
  it('refuses to write while another live holder has the lease, then writes once released', () => {
    const d = tmp();
    writeCoord(d, 'queue.md', 'one');
    const held = acquireLease(locks(d), COORD_LEASE, { ttlHard: COORD_LEASE_TTL_MS, heartbeatMs: COORD_LEASE_TTL_MS / 3 });
    expect(held).not.toBeNull();
    expect(() => { writeCoord(d, 'queue.md', 'two', 60); }).toThrow(/lease held/);
    expect(readCoord(d, 'queue.md')).toBe('one');
    if (held) releaseLease(held.lease);
    writeCoord(d, 'queue.md', 'two');
    expect(readCoord(d, 'queue.md')).toBe('two');
    const again = acquireLease(locks(d), COORD_LEASE, { ttlHard: 1000, heartbeatMs: 300 });
    expect(again).not.toBeNull(); // the write released its own lease
    if (again) releaseLease(again.lease);
  });

  it('reclaims a lease whose holder is dead and logs the reclaim', () => {
    const d = tmp();
    const dead = acquireLease(locks(d), COORD_LEASE, { ttlHard: COORD_LEASE_TTL_MS, heartbeatMs: COORD_LEASE_TTL_MS / 3, pid: 2_147_483_000 });
    expect(dead).not.toBeNull();
    writeCoord(d, 'queue.md', 'fresh', 200);
    expect(readCoord(d, 'queue.md')).toBe('fresh');
    expect(readFileSync(join(locks(d), 'coord-state-lease.log'), 'utf8')).toMatch(/reclaimed.*dead/);
  });

  it('two concurrent writer processes both finish and leave one whole file', async () => {
    const d = tmp();
    const sp = join(process.cwd(), '.scratch', `coord-writer-${String(process.pid)}.ts`);
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    writeFileSync(sp, `import { writeCoord } from '../tools/ci/coord-state';\nfor (let i = 0; i < 30; i++) writeCoord(${JSON.stringify(d)}, 'queue.md', String(process.argv[2]).repeat(2000));\n`);
    const run = (c: string): Promise<number | null> => new Promise((res) => { spawn('corepack', ['pnpm', 'exec', 'tsx', sp, c], { cwd: process.cwd(), stdio: 'ignore' }).on('close', res); });
    const codes = await Promise.all([run('a'), run('b')]);
    rmSync(sp, { force: true });
    expect(codes).toEqual([0, 0]);
    expect(/^(a+|b+)$/.test(readCoord(d, 'queue.md'))).toBe(true);
  }, 90_000);
});
