---
status: done
sim: no
size: S
added: 2026-12-08
---

# Unexport file-local constants in a11y and app modules

Remove `export` from constants nothing else imports: GIVE_UP_LABEL, GIVE_UP_CONFIRM_LABEL, GIVE_UP_CONFIRM_ANNOUNCEMENT (pause-dialog.ts),
ASSERTIVE_CLEAR_MS (announcer.ts), KEYS_HINT_MS, KEYS_HINT_FALLBACK_MS (arcade-keys-hint.ts), CHAT_MODE_LABELS (online-chat-setting.ts).
No behaviour change.
