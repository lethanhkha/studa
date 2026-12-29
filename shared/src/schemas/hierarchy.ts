import { z } from "zod";
import { SUBJECT_COLOR_KEYS } from "../constants.js";

export const createSemesterInputSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên học kỳ.").max(120),
  startDate: z.string().trim().nullable().optional(),
  endDate: z.string().trim().nullable().optional(),
  isCurrent: z.boolean().optional(),
});

export type CreateSemesterInput = z.infer<typeof createSemesterInputSchema>;

export const updateSemesterInputSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  startDate: z.string().trim().nullable().optional(),
  endDate: z.string().trim().nullable().optional(),
  isCurrent: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

export type UpdateSemesterInput = z.infer<typeof updateSemesterInputSchema>;

export const createSubjectInputSchema = z.object({
  semesterId: z.string().uuid(),
  name: z.string().trim().min(1, "Vui lòng nhập tên môn học.").max(120),
  code: z.string().trim().max(32).optional(),
  colorToken: z.enum(SUBJECT_COLOR_KEYS).default("cobalt"),
});

export type CreateSubjectInput = z.infer<typeof createSubjectInputSchema>;

export const updateSubjectInputSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  code: z.string().trim().max(32).optional(),
  colorToken: z.enum(SUBJECT_COLOR_KEYS).optional(),
  sortOrder: z.number().int().optional(),
});

export type UpdateSubjectInput = z.infer<typeof updateSubjectInputSchema>;

export const createChapterInputSchema = z.object({
  subjectId: z.string().uuid(),
  title: z.string().trim().min(1, "Vui lòng nhập tên chương hoặc buổi học.").max(160),
});

export type CreateChapterInput = z.infer<typeof createChapterInputSchema>;

export const updateChapterInputSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  sortOrder: z.number().int().optional(),
});

export type UpdateChapterInput = z.infer<typeof updateChapterInputSchema>;
