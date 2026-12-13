---
status: done
added: 2026-12-13
priority: low
---
# hero-finish-preview arg guard

`tools/assets/hero-finish-preview.ts` took `process.argv[2]` as the output dir, so `--help` or `--foo` created a directory of that name and extra args were ignored; a missing `sheets.generated.json` threw a raw stack. Verified real (`--help` wrote `--help/`).

Fixed: any arg starting with `-` or more than one positional prints a usage line and exits 2 before writing anything (reuses `exitUsage` from `bake-rig-args.ts`); a missing manifest is one stderr line, exit 1. Test: `tests/repo/hero-finish-preview-args.test.ts`.
