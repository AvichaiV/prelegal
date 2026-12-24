import { ApiError, requestJson, requestVoid } from "@/services/api";

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  created_at: string;
}

export async function fetchCurrentUser(
  signal?: AbortSignal
): Promise<UserProfile | null> {
  try {
    return await requestJson<UserProfile>(
      "/api/auth/me",
      { method: "GET", signal },
      "Could not check session"
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function signIn(params: {
  email: string;
  password: string;
}): Promise<UserProfile> {
  return requestJson<UserProfile>(
    "/api/auth/signin",
    {
      method: "POST",
      body: JSON.stringify(params),
    },
    "Sign in failed"
  );
}

export async function signUp(params: {
  email: string;
  password: string;
  name: string;
}): Promise<UserProfile> {
  return requestJson<UserProfile>(
    "/api/auth/signup",
    {
      method: "POST",
      body: JSON.stringify(params),
    },
    "Sign up failed"
  );
}

export async function signOut(): Promise<void> {
  await requestVoid(
    "/api/auth/signout",
    { method: "POST" },
    "Sign out failed"
  );
}
