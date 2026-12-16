import { describe, expect, it } from "vitest";
import { RISK_COLORS, formatDuration } from "./risk";

describe("risk utilities", () => {
  it("maps all 6 risk levels to distinct colors", () => {
    expect(Object.keys(RISK_COLORS)).toEqual([
      "Low",
      "Moderate",
      "High",
      "Severe",
      "No Travel",
      "Unknown",
    ]);
  });

  it("formats durations cleanly", () => {
    expect(formatDuration(1800)).toBe("30m");
    expect(formatDuration(5400)).toBe("1h 30m");
  });
});
