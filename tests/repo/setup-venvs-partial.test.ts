import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const script = join(root, 'tools', 'assets', 'setup-venvs.sh');
const scratch = join(root, '.scratch', 'setup-venvs-partial-test');

// Fake PYTHON: `-m venv DIR` makes DIR/bin/python, which fails on `-m pip`.
const stub = `#!/bin/sh
if [ "$1" = "-m" ] && [ "$2" = "venv" ]; then
  mkdir -p "$3/bin"
  printf '#!/bin/sh\\nexit 1\\n' > "$3/bin/python"
  chmod +x "$3/bin/python"
  exit 0
fi
exit 1
`;

describe('setup-venvs.sh with a failing pip', () => {
  it('leaves no half-built venv, so a rerun does not "keep" it', () => {
    rmSync(scratch, { recursive: true, force: true });
    mkdirSync(scratch, { recursive: true });
    const py = join(scratch, 'fakepython');
    writeFileSync(py, stub);
    chmodSync(py, 0o755);
    const home = join(scratch, 'home');
    const env = { ...process.env, CLAUDETMP: home, PYTHON: py };
    const run = () => spawnSync('sh', [script, 'venv'], { env, encoding: 'utf8' });
    for (let i = 0; i < 2; i++) {
      const r = run();
      expect(r.stdout).not.toContain('keep');
      expect(r.status).not.toBe(0);
      expect(existsSync(join(home, 'venv', 'bin', 'python'))).toBe(false);
      expect(existsSync(join(home, 'venv.tmp'))).toBe(false);
    }
    rmSync(scratch, { recursive: true, force: true });
  });
});
