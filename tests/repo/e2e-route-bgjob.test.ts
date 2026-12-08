import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { registerBgjob } from '../../tools/ci/e2e-bgjob';

const scratch = join(process.cwd(), '.scratch', 'bgjob-test');

describe('e2e router background job registration', () => {
  it('writes the stop-hook format and removes it on exit', async () => {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(scratch, { recursive: true });
    const root = mkdtempSync(join(scratch, 'locks-'));
    const un = registerBgjob('/abs/wt', 4242, { TTE_LOCK_ROOT: root });
    const files = readdirSync(join(root, 'bgjobs'));
    expect(files).toHaveLength(1);
    const txt = readFileSync(join(root, 'bgjobs', files[0] as string), 'utf8');
    expect(txt).toMatch(/"worktree": ?"\/abs\/wt"/);
    expect(txt).toMatch(/"pid": ?4242/);
    un();
    expect(existsSync(join(root, 'bgjobs', files[0] as string))).toBe(false);
  });

  it('is wired into the router entry point', () => {
    const src = readFileSync(join(process.cwd(), 'tools/ci/e2e-route.ts'), 'utf8');
    expect(src).toContain('registerBgjob(process.cwd(), process.pid');
    expect(src).toContain("process.on('exit', unregister)");
  });
});
