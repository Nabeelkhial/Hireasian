/**
 * Honesty helpers for notification preferences.
 * `expo-notifications` is NOT installed, so we can never claim OS push permission
 * was requested or granted. In-app alerts + saved preferences are the real surface.
 */

export type NotificationPrefs = {
  email_enabled: boolean;
  push_enabled: boolean;
  in_app_enabled: boolean;
};

export type NotificationPrefKey = keyof NotificationPrefs;

export type NotificationPrefsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; prefs: NotificationPrefs };

/** Remote (OS) push delivery is unavailable while expo-notifications is absent. */
export function remotePushAvailable(): false {
  return false;
}

export function inAppAlertsCopy(): {
  title: string;
  body: string;
  pushNote: string;
  emailNote: string;
} {
  return {
    title: "Notification preferences",
    body: "In-app alerts are active: matches, replies and reminders appear in your inbox inside OpenJobClaw.",
    pushNote:
      "Remote push delivery is rolling out. Saving this preference does not ask your phone for permission and does not mean push is on yet.",
    emailNote:
      "Email preference is saved. Outbound email is not sent until it is connected — we never show an email as sent unless it was.",
  };
}

/** Status line for the push preference row; never claims OS permission. */
export function pushStatusLabel(prefs: NotificationPrefs | null): string {
  if (!remotePushAvailable()) {
    return prefs?.push_enabled
      ? "Preference saved · remote push rolling out"
      : "Off · remote push rolling out";
  }
  return prefs?.push_enabled ? "On" : "Off";
}

/** True when copy would falsely claim OS-level permission or active remote push. */
export function claimsOsPermission(text: string): boolean {
  return /\b(os|device) (notification )?permission (granted|allowed|enabled)\b|push (is )?(now )?(enabled|active)\b|allow notifications/i.test(
    text,
  );
}

export function normalizePrefs(raw: Partial<NotificationPrefs> | null | undefined): NotificationPrefs {
  return {
    email_enabled: Boolean(raw?.email_enabled),
    push_enabled: Boolean(raw?.push_enabled),
    in_app_enabled: raw?.in_app_enabled === undefined ? true : Boolean(raw.in_app_enabled),
  };
}
