---
status: done
added: 2026-12-13
priority: medium
---

# key-fx-plate strict argument parsing

`tools/assets/key-fx-plate.ts` passed option values through `Number()` unchecked: a bad `--lo`/`--hi`, a trailing `--erode`, non-numeric sizes
or a short `--crop` gave NaN alpha (transparent PNG, exit 0), and a crop past the source edge wrapped rows. Now an exported pure `parseKeyArgs`
accepts only non-negative integers, lo < hi and a 4-integer crop; the script prints usage and exits 2 without writing the output. The
crop-fits-source check lives in `keyPlate`. Valid runs are byte-identical. Test: `tests/repo/key-fx-plate-args.test.ts`.
