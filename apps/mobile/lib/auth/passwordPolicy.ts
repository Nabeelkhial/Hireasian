export const PASSWORD_MIN_LENGTH = 8;

export function isPasswordStrongEnough(password: string): boolean {
  return password.length >= PASSWORD_MIN_LENGTH;
}

/** Disabled primary label when password is too short (onboarding step 1). */
export function passwordContinueLabel(password: string): string | null {
  if (!password) return "Add a password to continue";
  if (!isPasswordStrongEnough(password)) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters to continue`;
  }
  return null;
}

export function passwordStrengthHint(password: string): string {
  if (!password) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (!isPasswordStrongEnough(password)) {
    const left = PASSWORD_MIN_LENGTH - password.length;
    return `${left} more character${left === 1 ? "" : "s"} needed.`;
  }
  return "Password meets the minimum length.";
}