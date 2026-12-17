---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# relay-errors doc table pin

`src/game/net/ws/relay-errors.ts` and its test cited "docs/ONLINE-PROTOCOL.md section 7" for the error table, but the table is section 5 (section 7 is Reconnect). Both now cite section 5, and the test parses the section 5 rows (`0x000N` | name), maps each name to its `ERR_*` export (kebab to upper snake) and requires one row per export and one export per row with equal values.
