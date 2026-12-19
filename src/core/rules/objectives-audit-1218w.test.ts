import { describe, expect, it } from "vitest";
import { advanceChapter, objectivesMet, progress } from "./objectives";
import type { ObjectivesSave } from "./objectives";

// xp 5 -> level 5, xp 20 -> level 10, xp 50 -> level 15 (levelFromXp)
const g = (...xps: number[]) => xps.map((experience) => ({ experience }));
const sv = (chapter: number, xps: number[], completeTime?: number | null): ObjectivesSave => ({
  chapter,
  garrison: g(...xps),
  ...(completeTime === undefined ? {} : { completeTime }),
});

describe("objectives boundaries (audit 1218w)", () => {
  it("chapter 1 needs exactly level 5 on the first entry only", () => {
    expect(objectivesMet(sv(1, [4]))).toBe(false);
    expect(objectivesMet(sv(1, [5]))).toBe(true);
    expect(objectivesMet(sv(1, [7]))).toBe(true);
    expect(objectivesMet(sv(1, [8]))).toBe(false);
    expect(objectivesMet(sv(1, [20]))).toBe(false);
    expect(objectivesMet(sv(1, [0, 5]))).toBe(false);
    expect(objectivesMet(sv(1, []))).toBe(false);
  });
  it("chapters 2 and 3 need three characters at the exact level", () => {
    expect(objectivesMet(sv(2, [20, 20]))).toBe(false);
    expect(objectivesMet(sv(2, [20, 20, 20]))).toBe(true);
    expect(objectivesMet(sv(2, [20, 20, 5]))).toBe(false);
    expect(objectivesMet(sv(3, [50, 50]))).toBe(false);
    expect(objectivesMet(sv(3, [50, 50, 50]))).toBe(true);
    expect(objectivesMet(sv(3, [20, 20, 20]))).toBe(false);
    expect(objectivesMet(sv(9, [50, 50, 50]))).toBe(false);
  });
  it("completeTime 0 still counts as complete, null and undefined do not", () => {
    expect(objectivesMet(sv(4, [], 0))).toBe(true);
    expect(objectivesMet(sv(4, [], null))).toBe(false);
    expect(objectivesMet(sv(4, []))).toBe(false);
    expect(advanceChapter(sv(2, [], 0))).toBe(5);
    expect(advanceChapter(sv(2, [], null))).toBe(3);
  });
  it("progress text flips at exactly three", () => {
    expect(progress(sv(2, [20, 20]))[0]?.text).toBe("Garrison size: 2 - you need to capture 1 more characters");
    expect(progress(sv(2, [20, 20, 20]))[0]?.text).toBe("Garrison size: 3 - objective complete");
    expect(progress(sv(3, [50, 50]))[0]?.text).toBe("Number of Level 15 Characters: 2 - you need to level 1 more characters to Level 15");
    expect(progress(sv(3, [50, 50, 50]))[0]?.text).toBe("Number of Level 15 Characters: 3 - objective complete");
    expect(progress(sv(2, [20]))[1]?.text).toContain("Level 10 Characters: 1 - you need to level 2 more");
    expect(progress(sv(1, [3])).map((l) => l.text)).toEqual(["Current level of your elemental in your Garrison : 3", "You need to level this elemental 2 level(s) to meet the objectives of this chapter"]);
    expect(progress(sv(1, []))).toEqual([]);
    expect(progress(sv(4, [], 0))).toEqual([]);
    expect(progress(sv(4, []))).toHaveLength(1);
    expect(progress(sv(7, [1]))).toEqual([]);
    expect(progress(null)).toEqual([]);
  });
});
