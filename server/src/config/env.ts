import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3300),
  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL is required."),
  AUTH_SECRET: z
    .string()
    .trim()
    .min(32, "AUTH_SECRET must be at least 32 characters."),
  UPLOAD_DIR: z.string().trim().min(1, "UPLOAD_DIR is required."),
  CORS_ORIGINS: z
    .string()
    .trim()
    .min(1, "CORS_ORIGINS is required.")
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    )
    .refine((origins) => origins.length > 0, {
      message: "CORS_ORIGINS must include at least one origin.",
    }),
  CLIENT_DIST_DIR: z.string().trim().optional(),
});

export type AppConfig = z.infer<typeof envSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined>): AppConfig {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}
