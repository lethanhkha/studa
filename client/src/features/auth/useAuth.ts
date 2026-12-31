import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthUser, LoginRequest, LoginResponse } from "@studa/shared";
import { ApiClientError, apiFetch, setStoredAccessToken } from "../../lib/api/client";

export function useAuth() {
  const queryClient = useQueryClient();

  const meQuery = useQuery<AuthUser | null>({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        const res = await apiFetch<{ user: AuthUser }>("/api/v1/auth/me");
        return res.user;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const loginMutation = useMutation({
    mutationFn: async (input: LoginRequest) =>
      apiFetch<LoginResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      if (data.accessToken) {
        setStoredAccessToken(data.accessToken);
      }
      queryClient.setQueryData(["auth", "me"], data.user);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () =>
      apiFetch<{ ok: boolean }>("/api/v1/auth/logout", {
        method: "POST",
      }),
    onSuccess: () => {
      setStoredAccessToken(null);
      queryClient.setQueryData(["auth", "me"], null);
    },
  });

  return {
    user: meQuery.data ?? null,
    isLoading: meQuery.isLoading,
    loginError: loginMutation.error instanceof Error ? loginMutation.error.message : null,
    isLoggingIn: loginMutation.isPending,
    login: loginMutation.mutateAsync,
    logout: logoutMutation.mutateAsync,
  };
}
