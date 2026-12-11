import { AccessibilityInfo, Platform } from "react-native";

/**
 * Speaks a short status to VoiceOver. `accessibilityLiveRegion` is
 * Android-only, so iOS needs an explicit announcement. Queued so it does not
 * cut off what VoiceOver is already reading.
 */
export function announce(message: string) {
  const text = message.trim();
  if (!text) return;
  if (Platform.OS === "ios") {
    AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
  } else {
    AccessibilityInfo.announceForAccessibility(text);
  }
}
