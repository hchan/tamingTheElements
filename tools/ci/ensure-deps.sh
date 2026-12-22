#!/bin/sh
# Shared precheck for builder tooling (base:check, pool:check, check:builder): a fresh worktree has no node_modules, so
# `tsx` is missing. Installs offline when package.json is here; one-line error and exit 1 when that fails.
# TTE_ENSURE_DEPS_INSTALL overrides the install command (tests).
[ -x node_modules/.bin/tsx ] && exit 0
msg="node_modules missing: run corepack pnpm install --frozen-lockfile"
[ -f package.json ] || { echo "$msg" >&2; exit 1; }
echo "node_modules missing: installing offline" >&2
if [ -n "$TTE_ENSURE_DEPS_INSTALL" ]; then sh -c "$TTE_ENSURE_DEPS_INSTALL" >&2; else corepack pnpm install --offline --frozen-lockfile >&2; fi
[ -x node_modules/.bin/tsx ] || { echo "$msg (offline install failed)" >&2; exit 1; }
