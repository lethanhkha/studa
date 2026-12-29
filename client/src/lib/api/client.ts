import type { ApiErrorResponse } from "@studa/shared";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly requestId?: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    requestId?: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

export interface ApiFetchOptions extends RequestInit {
  bearerToken?: string | null;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { bearerToken, headers, ...rest } = options;
  const finalHeaders = new Headers(headers);

  if (rest.body && !(rest.body instanceof FormData) && !finalHeaders.has("Content-Type")) {
    finalHeaders.set("Content-Type", "application/json");
  }
  if (bearerToken) {
    finalHeaders.set("Authorization", `Bearer ${bearerToken}`);
  }

  const response = await fetch(path, {
    ...rest,
    credentials: "include",
    headers: finalHeaders,
  });

  if (!response.ok) {
    let parsed: ApiErrorResponse | null = null;
    try {
      parsed = (await response.json()) as ApiErrorResponse;
    } catch {
      parsed = null;
    }
    throw new ApiClientError(
      response.status,
      parsed?.error.code ?? "HTTP_ERROR",
      parsed?.error.message ?? `Yêu cầu thất bại (${response.status}).`,
      parsed?.error.requestId,
      parsed?.error.details,
    );
  }

  return (await response.json()) as T;
}
