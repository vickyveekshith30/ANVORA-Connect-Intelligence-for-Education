const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const TOKEN_STORAGE_KEY = "campuspulse_access_token";
const USER_STORAGE_KEY = "campuspulse_user";
const USN_STORAGE_KEY = "campuspulse_usn";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser<T = unknown>(): T | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function getStoredUsn(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(USN_STORAGE_KEY) || window.localStorage.getItem("usn");
}

export function saveStoredUsn(usn: string): void {
  if (typeof window === "undefined") return;
  const clean = usn.trim().toUpperCase();
  if (!clean) return;
  window.localStorage.setItem(USN_STORAGE_KEY, clean);
  window.localStorage.setItem("usn", clean);
}

export function saveAuthSession(token: string, user: unknown): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  const maybeUsn =
    typeof user === "object" && user !== null && "usn" in user
      ? (user as { usn?: string | null }).usn
      : null;
  if (maybeUsn) {
    saveStoredUsn(maybeUsn);
  } else {
    window.localStorage.removeItem(USN_STORAGE_KEY);
    window.localStorage.removeItem("usn");
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
  window.localStorage.removeItem(USN_STORAGE_KEY);
  window.localStorage.removeItem("usn");
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const { skipAuth = false, headers, ...rest } = options;
  const token = skipAuth ? null : getStoredToken();

  const mergedHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(headers as Record<string, string> | undefined),
  };
  if (token) {
    mergedHeaders["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: mergedHeaders,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const payload = await res.json();
      detail = payload.detail || payload.message || detail;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(res.status, detail);
  }

  return (await res.json()) as T;
}
