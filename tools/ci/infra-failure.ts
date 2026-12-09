/**
 * Pure: recognise infrastructure failures (disk full, tar write error, ssh drop) in the tail of a relayed remote job log, so a
 * builder does not report them as a test red. No exit code is reserved for it; the router prints `infraFailureLine` and keeps its verdict.
 */
export const INFRA_TAIL_LINES = 40;

const SIGNATURES: readonly (readonly [RegExp, string])[] = [
  [/tar: Write error/i, 'tar: Write error'],
  [/no space left on device/i, 'no space left on device'],
  // ssh and the 255 exit must share a line, or the 255 sits on the line right after the ssh line (never anywhere in the tail).
  [/\bssh\b[^\n]*\n?[^\n]*\b(?:exit(?: status| code)?|exited with|rc)[ =:]+255\b/i, 'ssh exit 255'],
];

/** The signature name found in the last INFRA_TAIL_LINES lines of `log`, or undefined (a real test failure). */
export function classifyInfraFailure(log: string): string | undefined {
  const tail = log.split('\n').slice(-INFRA_TAIL_LINES).join('\n');
  return SIGNATURES.find(([re]) => re.test(tail))?.[1];
}

export const infraFailureLine = (signature: string): string => `gate infra failure: ${signature} (not a test red)`;
