import crypto from "node:crypto";
import type { Context, MiddlewareHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { ZodError } from "zod";

export class AppError extends Error {
  public readonly status: ContentfulStatusCode;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: ContentfulStatusCode,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

import type { AppEnv } from "../types.js";

export const requestIdMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const existing = c.req.header("x-request-id");
  const requestId =
    existing && existing.length <= 64 ? existing : `req_${crypto.randomUUID()}`;
  c.set("requestId", requestId);
  c.header("x-request-id", requestId);
  await next();
};

export function handleAppError(err: Error, c: Context) {
  const requestId = (c.get("requestId") as string | undefined) ?? `req_${crypto.randomUUID()}`;

  if (err instanceof AppError) {
    return c.json(
      {
        error: {
          code: err.code,
          message: err.message,
          requestId,
          ...(err.details ? { details: err.details } : {}),
        },
      },
      err.status,
    );
  }

  if (err instanceof ZodError) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Dữ liệu đầu vào không hợp lệ.",
          requestId,
          details: { issues: err.issues.map((i) => ({ path: i.path, message: i.message })) },
        },
      },
      400,
    );
  }

  console.error(`[${requestId}] Unhandled server error:`, err.message);
  return c.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Đã xảy ra lỗi hệ thống nội bộ.",
        requestId,
      },
    },
    500,
  );
}
