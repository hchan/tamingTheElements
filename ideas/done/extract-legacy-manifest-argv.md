---
status: done
added: 2026-12-13
priority: low
---

# extract-legacy-manifest ignored its arguments

`tools/assets/extract-legacy-manifest.ts` regenerated and overwrote `src/game/assets/manifest.generated.json` on any invocation, including `--help`
or a stray flag. It now exports `main(argv)` that calls `rejectArgs` first (`--help` exit 0, anything else exit 2, nothing written); pinned by
`tests/repo/extract-legacy-manifest-argv.test.ts`. Manifest output unchanged.
