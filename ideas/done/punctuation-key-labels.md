---
status: done
added: 2026-12-13
priority: medium
---

# Punctuation key labels

`codeLabel` mapped Minus, Equal and Slash to glyphs but not Comma, Period or Quote, so the P1 action bar read "Comma" for the SF preset's Tag 3
while the P2 bar showed `,`. Fixed: `codeLabel` maps Comma, Period and Quote to `,` `.` `'`; test in
`src/game/platform/input/bindings-labels.test.ts`.
