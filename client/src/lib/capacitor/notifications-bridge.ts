import type { Reminder } from "@studa/shared";

interface CapacitorLocalNotificationsPlugin {
  requestPermissions?: () => Promise<{ display?: string }>;
  schedule: (options: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: { at: Date };
      extra?: Record<string, unknown>;
    }>;
  }) => Promise<unknown>;
  cancel: (options: { notifications: Array<{ id: number }> }) => Promise<unknown>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      LocalNotifications?: CapacitorLocalNotificationsPlugin;
    };
  };
}

const MAX_WEB_TIMEOUT_MS = 24 * 60 * 60 * 1000;
const webTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function reminderIdToNumericId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const positive = Math.abs(hash) % 2_000_000_000;
  return positive === 0 ? 1 : positive;
}

export async function cancelReminderNotification(reminderId: string): Promise<void> {
  const existingTimer = webTimers.get(reminderId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    webTimers.delete(reminderId);
  }

  if (typeof window === "undefined") return;
  const win = window as CapacitorWindow;
  const plugin = win.Capacitor?.Plugins?.LocalNotifications;
  if (win.Capacitor?.isNativePlatform?.() && plugin) {
    try {
      await plugin.cancel({
        notifications: [{ id: reminderIdToNumericId(reminderId) }],
      });
    } catch {
      // Ignore native cancel errors when notification is already gone.
    }
  }
}

export async function scheduleReminderNotification(
  reminder: Reminder,
): Promise<"capacitor" | "web" | "skipped"> {
  if (reminder.isCompleted || reminder.deletedAt) {
    await cancelReminderNotification(reminder.id);
    return "skipped";
  }

  const dueMs = new Date(reminder.dueAt).getTime();
  if (!Number.isFinite(dueMs)) return "skipped";

  const triggerMs = dueMs - reminder.notifyBeforeMinutes * 60_000;
  const delayMs = triggerMs - Date.now();
  if (delayMs <= 0) {
    return "skipped";
  }

  await cancelReminderNotification(reminder.id);

  if (typeof window !== "undefined") {
    const win = window as CapacitorWindow;
    const plugin = win.Capacitor?.Plugins?.LocalNotifications;
    if (win.Capacitor?.isNativePlatform?.() && plugin) {
      try {
        if (plugin.requestPermissions) {
          await plugin.requestPermissions();
        }
        await plugin.schedule({
          notifications: [
            {
              id: reminderIdToNumericId(reminder.id),
              title: reminder.kind === "deadline" ? `Deadline: ${reminder.title}` : `Ôn tập: ${reminder.title}`,
              body:
                reminder.notifyBeforeMinutes > 0
                  ? `Còn ${reminder.notifyBeforeMinutes} phút nữa đến hạn.`
                  : "Đã đến giờ học / nộp bài.",
              schedule: { at: new Date(triggerMs) },
              extra: {
                reminderId: reminder.id,
                noteId: reminder.noteId,
              },
            },
          ],
        });
        return "capacitor";
      } catch {
        return "skipped";
      }
    }
  }

  if (
    typeof Notification !== "undefined" &&
    Notification.permission === "granted" &&
    delayMs <= MAX_WEB_TIMEOUT_MS
  ) {
    const timer = setTimeout(() => {
      webTimers.delete(reminder.id);
      try {
        new Notification(reminder.title, {
          body:
            reminder.notifyBeforeMinutes > 0
              ? `Còn ${reminder.notifyBeforeMinutes} phút nữa đến hạn.`
              : "Đã đến giờ học / nộp bài.",
        });
      } catch {
        // Ignore browser notification runtime errors.
      }
    }, delayMs);
    webTimers.set(reminder.id, timer);
    return "web";
  }

  return "skipped";
}
