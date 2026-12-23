// `file.spec.ts:LINE[:COL]` arguments: Playwright takes them as is; the router strips the suffix only for its own file checks.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const LINE_SUFFIX = /(:\d+){1,2}$/;
const SPEC_WITH_LINE = /\.(spec|test)\.[cm]?[jt]sx?(:\d+){1,2}$/;

/** The spec path without a `:LINE[:COL]` suffix (any other argument comes back unchanged). */
export function stripSpecLine(arg: string): string {
  return SPEC_WITH_LINE.test(arg) ? arg.replace(LINE_SUFFIX, '') : arg;
}

/** Spec arguments that carry a line suffix but whose file does not exist under cwd. */
export function missingLineSpecs(args: readonly string[], cwd: string): string[] {
  return args.filter((a) => SPEC_WITH_LINE.test(a) && !existsSync(resolve(cwd, stripSpecLine(a))));
}
