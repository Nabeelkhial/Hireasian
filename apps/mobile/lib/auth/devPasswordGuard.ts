/** Known passwords that must never ship in release builds. */
export const KNOWN_DEV_BYPASS_PASSWORDS = ["hireasian-dev-pass"] as const;

export type ReleaseGuardOptions = {
  /** Defaults to global `__DEV__` when set. */
  isDev?: boolean;
};

/**
 * Block known dev bypass passwords in production builds.
 * Call before register/login with user-supplied passwords.
 */
export function assertPasswordAllowedForRelease(
  password: string,
  options?: ReleaseGuardOptions,
): void {
  const isDev =
    options?.isDev !== undefined
      ? options.isDev
      : typeof __DEV__ !== "undefined"
        ? Boolean(__DEV__)
        : false;
  if (isDev) return;
  if ((KNOWN_DEV_BYPASS_PASSWORDS as readonly string[]).includes(password)) {
    throw new Error("Dev bypass passwords are disabled in release builds.");
  }
}