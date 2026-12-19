---
status: done
added: 2026-12-17
priority: low
---

# Weak core tests, round 5

Replaced weak assertions with exact ones: codec fuzz loops (`not.toThrow` became a well-formed-result check plus empty-prefix code),
`checkOptions` valid case (returns undefined, exact RangeError messages for non-integer/negative), and `migrate` legacy `params`
(`toBeDefined` became `toEqual` of the preserved object). Each fails under a mutation of the code under test.
