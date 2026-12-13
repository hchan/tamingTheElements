---
status: done
added: 2026-12-13
priority: medium
---

# bake-source-hash.ts rejects missing or mistyped arguments

The CLI branch only ran when argv contained `--record`; no argument or a typo such as `--recrod` exited 0 and left the pin stale.
Now exactly `--record` records, `--help` prints usage (exit 0), anything else prints usage to stderr and exits 2. Test:
`tests/repo/bake-source-hash-args.test.ts` (pin file asserted unchanged). The pin file is untouched; the script is not in the hashed set.
