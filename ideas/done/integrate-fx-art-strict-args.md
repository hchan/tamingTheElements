---
status: done
added: 2026-12-13
priority: medium
---

# integrate-fx-art-strict-args

`tools/assets/integrate-roster24-fx-art.ts` dropped every `--` token and only checked for an exact `--check`, so `nykra --chek`, `--check=1` or `--dry-run` ran an install (overwriting `public/assets/img/fx/*.png`) and a third positional was ignored.

Fixed: exported pure `parseIntegrateArgs(argv)` accepts only `<hero> [srcDir] [--check]` (at most one `--check`); anything else prints usage and exits 2 before any copy (same pattern as `tools/assets/bake-rig-args.ts`). Pinned by `tests/repo/integrate-fx-art-args.test.ts`.
