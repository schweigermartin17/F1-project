import { describe, expect, it } from "vitest";

import { remaining } from "./remaining";

const MIN = 60_000;

describe("remaining", () => {
  it("speaks in the two largest units", () => {
    expect(remaining(4 * MIN)).toBe("in 4 Min");
    expect(remaining((9 * 60 + 12) * MIN)).toBe("in 9 Std 12 Min");
    expect(remaining(3 * 60 * MIN)).toBe("in 3 Std");
    expect(remaining((2 * 1440 + 3 * 60 + 20) * MIN)).toBe("in 2 Tagen 3 Std");
    expect(remaining(1440 * MIN)).toBe("in 1 Tag");
  });

  it("rounds a started minute up and ends at the start", () => {
    expect(remaining(20_000)).toBe("in 1 Min");
    expect(remaining(0)).toBeNull();
    expect(remaining(-5 * MIN)).toBeNull();
  });
});
