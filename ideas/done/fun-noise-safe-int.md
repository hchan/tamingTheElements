---
status: done
priority: low
added: 2026-12-08
---
# fun-noise-pure: reject non-safe integers

Goal: parseFunNoiseArgs rejects digit strings beyond Number.MAX_SAFE_INTEGER (hex, 1e1, floats, Infinity already rejected by the digits regex).
