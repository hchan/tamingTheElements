---
status: done
priority: low
added: 2026-12-08
---
# parseBase rejects an empty base value

`parseBase` returned '' for `--base ''` or `--base=`, so git diffed against an empty ref. An empty value now falls back to the default, like a missing value.
