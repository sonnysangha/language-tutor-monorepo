import { setAudioModeAsync } from "expo-audio";

/**
 * iOS audio session modes for the app.
 *
 * expo-audio leaves the session on iOS's default `soloAmbient` category,
 * which the ringer switch mutes. Phrase and tutor audio must play with the
 * switch on silent, so playback uses `playsInSilentMode` (category
 * `.playback`). A voice call needs the mic as well, so it switches to
 * `.playAndRecord` with `defaultToSpeaker` (and Bluetooth headsets): WebRTC
 * would otherwise route the tutor to the earpiece.
 */
type Mode = "playback" | "call";

let current: Mode | null = null;
let pending: Promise<void> | null = null;

async function apply(mode: Mode, force = false) {
  if (!force && current === mode) return;
  // Serialize mode changes so a late playback switch can't undo a call switch.
  const prev = pending ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      await setAudioModeAsync(
        mode === "call"
          ? {
              playsInSilentMode: true,
              allowsRecording: true,
              interruptionMode: "doNotMix",
              shouldRouteThroughEarpiece: false,
            }
          : {
              playsInSilentMode: true,
              allowsRecording: false,
              interruptionMode: "duckOthers",
            }
      );
      current = mode;
    });
  pending = next;
  try {
    await next;
  } catch {
    // A failed mode change must never block playback or a call.
  } finally {
    if (pending === next) pending = null;
  }
}

/**
 * Phrase and tutor audio: plays even with the ringer switch on silent. Pass
 * `force` after a call, since WebRTC may have changed the session itself.
 */
export function enterPlaybackAudioMode(force = false) {
  return apply("playback", force);
}

/**
 * Voice call: mic + loudspeaker. Pass `force` once the call is connected,
 * because WebRTC reconfigures the session when its audio unit starts.
 */
export function enterCallAudioMode(force = false) {
  return apply("call", force);
}
