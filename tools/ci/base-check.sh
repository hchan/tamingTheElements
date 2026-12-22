#!/bin/sh
# Wrapper for `pnpm base:check`: a fresh worktree without node_modules used to print
# "tsx: command not found" and the builder carried on, so the base sha was never verified.
# ensure-deps.sh installs offline when missing, else exits 1 with "node_modules missing: run corepack pnpm install --frozen-lockfile".
sh "$(dirname "$0")/ensure-deps.sh" || exit 1
exec node_modules/.bin/tsx tools/ci/base-check.ts "$@"
