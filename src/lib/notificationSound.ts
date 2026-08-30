let audio: HTMLAudioElement | null = null;

/** Plays the short notification chime at /sounds/notification.wav. Swallows
 * autoplay-policy rejections silently — the sound is a nice-to-have, never
 * something that should surface an error to the user. */
export function playNotificationSound() {
  if (!audio) {
    audio = new Audio('/sounds/notification.wav');
    audio.volume = 0.6;
  }
  audio.currentTime = 0;
  void audio.play().catch(() => {
    // Blocked by the browser's autoplay policy (no prior user gesture yet) —
    // harmless, the visual badge/toast still updates.
  });
}
