import type { ApiErrorResponse } from "@studa/shared";

const ACCESS_TOKEN_STORAGE_KEY = "studa-access-token";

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

export function isNativeAndroid(): boolean {
  if (typeof window === "undefined") return false;
  return (
    (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() ===
    true
  );
}

export function getClientPlatform(): "android" | "web" {
  return isNativeAndroid() ? "android" : "web";
}

export function getApiBaseUrl(): string {
  const raw =
    (import.meta.env?.VITE_API_BASE_URL as string | undefined) ||
    (isNativeAndroid() ? "https://studa.lethanhkha.id.vn" : "");
  return raw.trim().replace(/\/+$/, "");
}

export function resolveApiUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `${getApiBaseUrl()}${path}`;
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAccessToken(token: string | null): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (token) {
      window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors (private mode / quota).
  }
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
  const effectiveToken = bearerToken ?? getStoredAccessToken();
  if (effectiveToken) {
    finalHeaders.set("Authorization", `Bearer ${effectiveToken}`);
  }

  const response = await fetch(resolveApiUrl(path), {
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
