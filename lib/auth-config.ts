export const SESSION_COOKIE = "firmexpo_ecom_session";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14;
export const SESSION_MAX_AGE_SECONDS = SESSION_TTL_MS / 1000;

export type AppRole = "BUYER" | "DEALER" | "ADMIN";

export const ROLE_HOME: Record<AppRole, string> = {
  BUYER: "/account",
  DEALER: "/dealer",
  ADMIN: "/admin",
};

export function isSafeNextPath(value: string | null | undefined): boolean {
  if (!value) return false;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return false;
  }
  return !value.startsWith("/api/");
}

export function getSafeNextPath(
  value: string | null | undefined,
  fallback = "/account",
): string {
  return isSafeNextPath(value) ? (value as string) : fallback;
}
