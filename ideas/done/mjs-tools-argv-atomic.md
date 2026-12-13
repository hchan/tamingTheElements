---
status: done
added: 2026-12-13
priority: low
---

# mjs tools: argv checks and atomic writes

`tools/gen/gen-ability-sounds.mjs` and `tools/relay-package/build.mjs` ignored extra args and flags (`--help` ran the build and wiped dist) and wrote
non-atomically. Both now print usage for `-h`/`--help` (exit 0), exit 2 on any other flag or extra positional before any write, and write via temp file plus
rename. Test: `tests/repo/mjs-tools-argv.test.ts`. Generated output bytes are unchanged.
