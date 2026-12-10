---
status: done
priority: low
added: 2026-12-08
---
# quoteText prototype keys

Goal: quoteText must ignore inherited keys (constructor, __proto__, toString) in both id and locale lookups; use Object.hasOwn.
