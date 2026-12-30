import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { applyQuickStartTemplate } from "../src/features/home/quick-start";
import { studaDb } from "../src/lib/db/studa-db";
import { getGreetingForKha } from "../src/lib/theme/skyward-helpers";

describe("Skyward Paper Studio helpers & quick-start templates", () => {
  beforeEach(async () => {
    await studaDb.delete();
    await studaDb.open();
  });

  it("returns personalized Vietnamese greetings across all 4 times of day", () => {
    expect(getGreetingForKha(new Date(2026, 11, 30, 8, 0)).greeting).toContain("buổi sáng, Kha");
    expect(getGreetingForKha(new Date(2026, 11, 30, 14, 0)).greeting).toContain("buổi chiều, Kha");
    expect(getGreetingForKha(new Date(2026, 11, 30, 20, 0)).greeting).toContain("buổi tối");
    expect(getGreetingForKha(new Date(2026, 11, 30, 20, 0)).greeting).toContain("Kha");
    expect(getGreetingForKha(new Date(2026, 11, 30, 2, 0)).greeting).toContain("Cày khuya");
    expect(getGreetingForKha(new Date(2026, 11, 30, 2, 0)).greeting).toContain("Kha");
  });

  it("creates IT semester quick-start template with 3 subjects, chapters, welcome note, and sync outbox", async () => {
    const result = await applyQuickStartTemplate("it-semester");
    expect(result.semesterId).toBeTruthy();
    expect(result.firstSubjectId).toBeTruthy();
    expect(result.firstNoteId).toBeTruthy();

    expect(await studaDb.semesters.count()).toBe(1);
    expect(await studaDb.subjects.count()).toBe(3);
    expect(await studaDb.chapters.count()).toBe(3);
    expect(await studaDb.notes.count()).toBe(1);
    expect(await studaDb.syncOutbox.count()).toBe(8);
  });
});
