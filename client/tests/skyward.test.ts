import { describe, expect, it } from "vitest";
import { getGreetingForKha } from "../src/lib/theme/skyward-helpers";

describe("Skyward Paper Studio helpers", () => {
  it("returns personalized Vietnamese greetings across all 4 times of day", () => {
    expect(getGreetingForKha(new Date(2026, 11, 30, 8, 0)).greeting).toContain("buổi sáng, Kha");
    expect(getGreetingForKha(new Date(2026, 11, 30, 14, 0)).greeting).toContain("buổi chiều, Kha");
    expect(getGreetingForKha(new Date(2026, 11, 30, 20, 0)).greeting).toContain("buổi tối");
    expect(getGreetingForKha(new Date(2026, 11, 30, 20, 0)).greeting).toContain("Kha");
    expect(getGreetingForKha(new Date(2026, 11, 30, 2, 0)).greeting).toContain("Cày khuya");
    expect(getGreetingForKha(new Date(2026, 11, 30, 2, 0)).greeting).toContain("Kha");
  });
});
