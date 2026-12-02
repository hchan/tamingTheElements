#!/bin/sh
# Wrapper for `pnpm base:check`: a fresh worktree without node_modules used to print
# "tsx: command not found" and the builder carried on, so the base sha was never verified.
if [ ! -x node_modules/.bin/tsx ]; then
  echo "node_modules missing: run corepack pnpm install --frozen-lockfile" >&2
  exit 1
fi
exec node_modules/.bin/tsx tools/ci/base-check.ts "$@"
