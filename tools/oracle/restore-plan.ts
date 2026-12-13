// Pure plan for tools/oracle/restore.ts: no git, tar or filesystem access, so the credentials guard is unit-testable.
import { resolve } from 'node:path';

export const ORACLE_TAG = 'legacy-crafty-1.0';
/** Credentials file that must never be extracted. */
export const ORACLE_EXCLUDE = 'war/WEB-INF/user.properties';

export interface RestorePlan {
  readonly tag: string;
  readonly out: string;
  readonly exclude: string;
  readonly archiveArgs: readonly string[];
  readonly tarArgs: readonly string[];
}

export function restorePlan(env: Readonly<Record<string, string | undefined>>, root: string): RestorePlan {
  const out = env['TTE_ORACLE_DIR'] ?? resolve(root, '.oracle');
  return {
    tag: ORACLE_TAG,
    out,
    exclude: ORACLE_EXCLUDE,
    archiveArgs: ['archive', '--format=tar', ORACLE_TAG, 'war'],
    tarArgs: ['-x', '--exclude', ORACLE_EXCLUDE, '-C', out],
  };
}
