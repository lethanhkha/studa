import { z } from "zod";
import { REMINDER_KINDS, REMINDER_PRIORITIES } from "../constants.js";

export const createReminderInputSchema = z.object({
  subjectId: z.string().uuid(),
  noteId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Vui lòng nhập tiêu đề.").max(200),
  kind: z.enum(REMINDER_KINDS).optional(),
  priority: z.enum(REMINDER_PRIORITIES).optional(),
  dueAt: z.string().min(1, "Vui lòng chọn thời hạn."),
  notifyBeforeMinutes: z.number().int().min(0).max(10080).optional(),
});

export type CreateReminderInput = z.infer<typeof createReminderInputSchema>;

export const updateReminderInputSchema = createReminderInputSchema
  .partial()
  .extend({
    isCompleted: z.boolean().optional(),
  });

export type UpdateReminderInput = z.infer<typeof updateReminderInputSchema>;
