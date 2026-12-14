import * as Speech from "expo-speech";
import type { Gender } from "@/types";

/**
 * Speaks Indonesian (id-ID) feedback with voice pitch/rate calibrated by student gender:
 * - LAKI_LAKI: pitch 0.85, rate 0.98
 * - PEREMPUAN: pitch 1.15, rate 1.0
 */
export function speakByGender(
  text: string,
  gender?: Gender | null,
  enabled = true
): void {
  if (!enabled || !text.trim()) return;
  try {
    Speech.stop();
    const isMale = gender === "LAKI_LAKI";
    const isFemale = gender === "PEREMPUAN";
    Speech.speak(text, {
      language: "id-ID",
      pitch: isMale ? 0.85 : isFemale ? 1.15 : 1.0,
      rate: isMale ? 0.98 : 1.0,
    });
  } catch {
    // Graceful no-op on environments without TTS support
  }
}
