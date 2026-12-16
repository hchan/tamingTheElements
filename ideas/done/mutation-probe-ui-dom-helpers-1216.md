---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of tab-wrap, keyboard, version and subline

One sed mutation per run, only the module's test run (`--project dom` or `core`, counts confirmed non-zero), reverted from a backup copy.
No production edits. guide*.ts and subline's single test were left as is (subline `${id}Sub` mutant was red).
New cases: `tab-wrap-edges.dom.test.ts`, `keyboard-edges.test.ts`, `version.test.ts`.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| tab-wrap | tabindex `< 0` to `<= 0`; Shift+Tab `at <= 0` to `< 0`; drop SUMMARY check; drop `at === -1` re-entry | red x4 | |
| tab-wrap | `[hidden], [inert]` to `[hidden]` | green | stop inside `[inert]` skipped |
| tab-wrap | radio `el.checked && !cur.checked` to `!cur.checked` | green | unchecked group keeps the first radio |
| tab-wrap | drop metaKey / ctrlKey / altKey guard | green x3 | Tab with each modifier left alone |
| tab-wrap | drop `el.name === ''` in the group loop | green | none: equivalent, the final filter has the same guard (unnamed radios test added anyway) |
| keyboard | Space-only (drop Spacebar); drop `hasHref`; drop `''` from text types | red x3 | |
| keyboard | `ce !== 'false'` to `true` | green | contenteditable="false" still goes back |
| keyboard | `tutorial` route case renamed; `loading` owner renamed | green x2 | backHash and escapeOwner pinned per route |
| version | `DEV === true` to `!== false`; `MODE === 'test'` to `!== 'production'`; commit string check to `!== undefined` | green x3 | undefined DEV, staging mode, non-string values |
| subline | `${id}Sub` to `id` | red | |
