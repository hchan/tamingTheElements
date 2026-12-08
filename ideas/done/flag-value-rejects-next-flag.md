---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---
# flagValue must not return the next flag as a value
`flagValue(['--kind','--n','5'],'--kind')` returns '--n'; return undefined when the next token starts with `--`, and accept `--kind=pc`.
