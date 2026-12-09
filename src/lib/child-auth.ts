export const CHILD_USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,23}$/;

/** Child usernames are global, email-safe handles chosen by the parent. */
export function normalizeChildUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function isValidChildUsername(username: string): boolean {
  return CHILD_USERNAME_PATTERN.test(normalizeChildUsername(username));
}

/** Synthetic addresses are used only by the auth provider; they cannot receive email. */
export function childEmailForUsername(username: string): string {
  return `${normalizeChildUsername(username)}@child.noor.local`;
}

/** Only local absolute paths may be used for post-login navigation. */
export function safeInternalPath(value: unknown): string | undefined {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : undefined;
}
