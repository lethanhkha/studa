import { z } from "zod";

export const createNoteInputSchema = z.object({
  subjectId: z.string().uuid(),
  chapterId: z.string().uuid().nullable().optional(),
  title: z.string().trim().max(240).optional(),
  contentJson: z.record(z.unknown()).optional(),
  contentText: z.string().optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export type CreateNoteInput = z.infer<typeof createNoteInputSchema>;

export const updateNoteInputSchema = z.object({
  title: z.string().trim().max(240).optional(),
  chapterId: z.string().uuid().nullable().optional(),
  contentJson: z.record(z.unknown()).optional(),
  contentText: z.string().optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export type UpdateNoteInput = z.infer<typeof updateNoteInputSchema>;

export const createTagInputSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên thẻ.").max(60),
});

export type CreateTagInput = z.infer<typeof createTagInputSchema>;
