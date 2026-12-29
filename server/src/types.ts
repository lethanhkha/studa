import type { AuthUser } from "@studa/shared";

export interface AppVariables {
  requestId: string;
  owner: AuthUser;
  sessionId: string;
}

export interface AppEnv {
  Variables: AppVariables;
}
