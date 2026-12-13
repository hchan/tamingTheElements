---
status: done
added: 2026-12-13
---

# Lazy route focus heading

After a lazy-loaded route opened, focus stayed on BODY (Training): the router's focusHeading ran before the chunk mounted.
Fix: lazyScreen focuses the heading after the deferred mount when focus is on body or null and the visit is not left.
