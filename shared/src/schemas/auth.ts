import { z } from "zod";

export const loginRequestSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ.").max(255),
  password: z.string().min(1, "Vui lòng nhập mật khẩu.").max(255),
  platform: z.enum(["web", "android"]).default("web"),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const authUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
});

export type AuthUser = z.infer<typeof authUserSchema>;

export const loginResponseSchema = z.object({
  user: authUserSchema,
  expiresAt: z.string(),
  accessToken: z.string().optional(),
});

export type LoginResponse = z.infer<typeof loginResponseSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    details: z.record(z.unknown()).optional(),
  }),
});

export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;
