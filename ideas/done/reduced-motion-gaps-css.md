---
status: done
added: 2026-12-15
priority: low
---

# Reduced-motion coverage guard for css partials

Audit of src/ui/styles (24 partials): tour-pick.css, online-screen.css, training-panel.css and every other partial without a
`prefers-reduced-motion` block declare no animation, transition or @keyframes, so there is no gap to fix. Every partial that does
animate (guide, idle-aura, match-end, menu-motion, online-chat, team-reveal, team-stack, vs-montage) already has a block.
No 01-base.css exists. Added tests/repo/css-reduced-motion.test.ts (detector, shrink-only empty allowlist, bad-input case).
Unproven visually; no browser run.
