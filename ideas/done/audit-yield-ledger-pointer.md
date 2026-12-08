---
status: done
added: 2026-11-30
sim: no
size: small
---

# Audit: yield-ledger pointer in art-efficiency rule

The /doctor audit left the yield-ledger pointer in `.claude/rules/art-efficiency.md` unchecked. `tools/assets/roster24-art/yield-ledger.py` exists (checked 2026-11-30); verify the rule text still matches what the script does and fix any drift.
