/**
 * The browser calls the API through this site, at /api — see the rewrite in
 * next.config.ts. Same-origin requests need no CORS headers, and the session
 * cookie is written on this site's own domain, so the browser always sends it
 * back. Server-side code (app/lib/api.server.ts) talks to the API directly.
 */
export const API_BASE = "/api";

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  auth_provider: string;
  avatar_url: string | null;
  avatar_updated_at: string | null;
  is_verified?: boolean;
  bio: string | null;
  location: string | null;
  website: string | null;
  date_of_birth: string | null;
  gender: string | null;
  premium_until: string | null;
  created_at: string;
}

export interface ProfileUpdateInput {
  name: string;
  bio: string;
  location: string;
  website: string;
  date_of_birth: string;
  gender: string;
}

interface AuthResponse {
  message?: string;
  user?: User;
  error?: string;
  requiresVerification?: boolean;
  /** Machine-readable reason, e.g. 'PASSWORD_NOT_SET' on a 409 from /auth/login. */
  code?: string;
  /** When the code was sent, so the page can say which email is the current one. */
  sentAt?: string;
}

/** Auth failure carrying the HTTP status and response body, so callers can branch. */
export class AuthError extends Error {
  constructor(
    public status: number,
    message: string,
    public data: AuthResponse = {}
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export class AuthApiError extends AuthError {
  constructor(status: number, message: string, data: AuthResponse = {}) {
    super(status, message, data);
    this.name = "AuthApiError";
  }
}

/**
 * The request never reached the API.
 *
 * The browser calls the API through this site (see the rewrite in
 * next.config.ts), so this means the site's own proxy could not reach the
 * API. The old message ("Unable to reach the server") hid which one it was.
 */
const unreachable = (): AuthError =>
  new AuthError(
    0,
    "Cannot reach the API through this site. Check that the API is running and that the site's API URL is correct."
  );

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
      ...options,
    });
  } catch {
    throw unreachable();
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new AuthError(res.status, data.error || "Something went wrong", data);
  }

  return data as T;
}

export async function loginUser(
  email: string,
  password: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
  locale: string = 'en'
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password, locale }),
  });
}

export async function logoutUser(): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/logout");
}

export async function verifyEmail(
  email: string,
  code: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ email, code }),
  });
}

export async function resendVerificationCode(
  email: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}
/**
 * Starts the set/reset password flow.
 *
 * The API answers 200 whether or not the address has an account, so the
 * caller must not tell the user whether the email exists.
 */
export async function forgotPassword(
  email: string,
  locale: string = "en"
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email, locale }),
  });
}

/** Sets a new password with the emailed code, and signs the user in. */
export async function resetPassword(
  email: string,
  code: string,
  password: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ email, code, password }),
  });
}

/** Sets a new password from a magic link, and signs the user in. */
export async function resetPasswordWithToken(
  token: string,
  password: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export async function getCurrentUser(): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/auth/me");
}

export async function checkVerificationStatus(): Promise<{ verified: boolean }> {
  return apiFetch<{ verified: boolean }>("/auth/check-verification");
}

export async function updateUserProfile(
  fields: ProfileUpdateInput
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(fields),
  });
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/me/password", {
    method: "PATCH",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function uploadAvatar(file: File): Promise<AuthResponse> {
  const formData = new FormData();
  formData.append("avatar", file);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/me/avatar`, {
      method: "PATCH",
      credentials: "include",
      body: formData,
    });
  } catch {
    throw unreachable();
  }

  const data = await res.json();
  if (!res.ok) {
    throw new AuthError(res.status, data.error || "Something went wrong", data);
  }
  return data as AuthResponse;
}

export async function removeAvatarRequest(): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/me/avatar", { method: "DELETE" });
}

/**
 * The API's own address, for the one call that cannot go through the proxy.
 *
 * The Google round trip has to stay on the API's host: Google sends the
 * browser back to the registered redirect URI, which lives there, and the
 * state that belongs to the request is kept in that host's session. So the
 * sign-in starts on the API, and the API sends the browser back to the site
 * afterwards.
 */
export const API_ORIGIN = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

export function getGoogleAuthUrl(): string {
  // The API only accepts a return address it is allowed to talk to, so this
  // cannot be used to redirect anyone somewhere else.
  const site = typeof window !== "undefined" ? window.location.origin : "";
  return `${API_ORIGIN}/auth/google${site ? `?site=${encodeURIComponent(site)}` : ""}`;
}

/**
 * Exchanges the one-time token from a finished Google sign-in for a session.
 *
 * Google sends the browser back to the API's own address, so the API cannot
 * write a session cookie that this site would receive. It hands over a token
 * instead, and the site swaps it for a session here — the cookie is then
 * written on this site's domain, where the browser always sends it back.
 */
export async function exchangeGoogleHandover(token: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/google/exchange", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}
