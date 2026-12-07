import { describe, expect, it } from "vitest";
import {
  claimsOsPermission,
  inAppAlertsCopy,
  normalizePrefs,
  pushStatusLabel,
  remotePushAvailable,
} from "./permissionHonesty";

describe("notification permission honesty", () => {
  it("never reports remote push as available while expo-notifications is absent", () => {
    expect(remotePushAvailable()).toBe(false);
  });

  it("copy says in-app alerts are active and push is rolling out", () => {
    const c = inAppAlertsCopy();
    expect(c.body.toLowerCase()).toContain("in-app alerts are active");
    expect(c.pushNote.toLowerCase()).toContain("rolling out");
    expect(c.pushNote.toLowerCase()).toContain("does not ask your phone for permission");
  });

  it("never claims OS permission was granted", () => {
    const c = inAppAlertsCopy();
    for (const text of [c.title, c.body, c.pushNote, c.emailNote]) {
      expect(claimsOsPermission(text)).toBe(false);
    }
    expect(claimsOsPermission(pushStatusLabel({ email_enabled: false, push_enabled: true, in_app_enabled: true }))).toBe(false);
    expect(claimsOsPermission("Device permission granted")).toBe(true);
    expect(claimsOsPermission("Allow notifications")).toBe(true);
  });

  it("push status label stays honest whether the preference is on or off", () => {
    expect(pushStatusLabel(null)).toMatch(/rolling out/);
    expect(pushStatusLabel({ email_enabled: false, push_enabled: true, in_app_enabled: true })).toMatch(
      /preference saved/i,
    );
  });

  it("never claims live remote push while remotePushAvailable is false", () => {
    expect(remotePushAvailable()).toBe(false);
    const prefs = { email_enabled: false, push_enabled: true, in_app_enabled: true };
    for (const text of [pushStatusLabel(null), pushStatusLabel(prefs), inAppAlertsCopy().pushNote]) {
      expect(claimsOsPermission(text)).toBe(false);
      expect(text.toLowerCase()).toContain("rolling out");
    }
  });

  it("normalizePrefs defaults in-app on and others off", () => {
    expect(normalizePrefs(undefined)).toEqual({
      email_enabled: false,
      push_enabled: false,
      in_app_enabled: true,
    });
    expect(normalizePrefs({ in_app_enabled: false, push_enabled: true })).toEqual({
      email_enabled: false,
      push_enabled: true,
      in_app_enabled: false,
    });
  });
});
