import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { studaDb } from "../src/lib/db/studa-db";
import { createSemester, createSubject } from "../src/lib/repositories/hierarchy-repo";
import { createNote } from "../src/lib/repositories/note-repo";
import {
  countIncompleteReminders,
  createReminder,
  groupRemindersByBucket,
  listActiveReminders,
  softDeleteReminder,
  toggleReminderCompleted,
} from "../src/lib/repositories/reminder-repo";

describe("S5 Reminders & Deadlines — TC-11 & TC-12 bridge", () => {
  beforeEach(async () => {
    await studaDb.delete();
    await studaDb.open();
    vi.restoreAllMocks();
  });

  it("TC-11: groups reminders into overdue/today/upcoming/completed and updates counts on toggle and delete", async () => {
    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const sub = await createSubject({ semesterId: sem.id, name: "Giải tích 2" });
    const note = await createNote({ subjectId: sub.id, title: "Ôn tập tích phân" });

    const now = new Date(2026, 11, 29, 10, 0, 0);
    const overdueAt = new Date(2026, 11, 28, 12, 0, 0).toISOString();
    const todayAt = new Date(2026, 11, 29, 18, 0, 0).toISOString();
    const upcomingAt = new Date(2026, 11, 31, 9, 0, 0).toISOString();

    const rOverdue = await createReminder({
      subjectId: sub.id,
      noteId: note.id,
      title: "Nộp lab quá hạn",
      dueAt: overdueAt,
      priority: "high",
    });
    const rToday = await createReminder({
      subjectId: sub.id,
      title: "Ôn chương 4 hôm nay",
      kind: "review",
      dueAt: todayAt,
    });
    const rUpcoming = await createReminder({
      subjectId: sub.id,
      title: "Thi giữa kỳ",
      dueAt: upcomingAt,
    });
    const rDone = await createReminder({
      subjectId: sub.id,
      title: "Bài tập đã hoàn thành",
      dueAt: todayAt,
    });
    await toggleReminderCompleted(rDone.id);

    const active = await listActiveReminders();
    expect(countIncompleteReminders(active)).toBe(3);

    const buckets = groupRemindersByBucket(active, now);
    expect(buckets.overdue.map((r) => r.id)).toEqual([rOverdue.id]);
    expect(buckets.today.map((r) => r.id)).toEqual([rToday.id]);
    expect(buckets.upcoming.map((r) => r.id)).toEqual([rUpcoming.id]);
    expect(buckets.completed.map((r) => r.id)).toEqual([rDone.id]);

    await softDeleteReminder(rUpcoming.id);
    const afterDelete = await listActiveReminders();
    expect(afterDelete.some((r) => r.id === rUpcoming.id)).toBe(false);
    expect(countIncompleteReminders(afterDelete)).toBe(2);
  });

  it("TC-12 bridge: schedules and cancels Capacitor LocalNotifications on Android native", async () => {
    const scheduleSpy = vi.fn().mockResolvedValue(undefined);
    const cancelSpy = vi.fn().mockResolvedValue(undefined);
    const requestPermissionsSpy = vi.fn().mockResolvedValue({ display: "granted" });

    Object.defineProperty(globalThis, "window", {
      value: {
        Capacitor: {
          isNativePlatform: () => true,
          Plugins: {
            LocalNotifications: {
              requestPermissions: requestPermissionsSpy,
              schedule: scheduleSpy,
              cancel: cancelSpy,
            },
          },
        },
      },
      configurable: true,
    });

    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const sub = await createSubject({ semesterId: sem.id, name: "Hệ điều hành" });
    const futureDue = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

    const reminder = await createReminder({
      subjectId: sub.id,
      title: "Ôn Semaphore",
      kind: "review",
      dueAt: futureDue,
      notifyBeforeMinutes: 30,
    });

    expect(scheduleSpy).toHaveBeenCalledTimes(1);
    const scheduledArg = scheduleSpy.mock.calls[0]?.[0] as {
      notifications: Array<{ schedule: { at: Date } }>;
    };
    const expectedTrigger = new Date(futureDue).getTime() - 30 * 60_000;
    expect(Math.abs(scheduledArg.notifications[0]!.schedule.at.getTime() - expectedTrigger)).toBeLessThan(1000);

    await toggleReminderCompleted(reminder.id);
    expect(cancelSpy).toHaveBeenCalled();
  });
});
