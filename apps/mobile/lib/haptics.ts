import * as Haptics from "expo-haptics";

/** Fire-and-forget haptics; never throws (web / unsupported devices). */
export function hapticLight() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export function hapticSuccess() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}

/** Chip toggles, segmented changes, slider detents. */
export function hapticSelection() {
  void Haptics.selectionAsync().catch(() => undefined);
}
