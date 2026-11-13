/**
 * True when a live in-browser camera preview should be used instead of the
 * `<input capture>` attribute. Desktop browsers ignore `capture` (they just
 * open the file picker), while phones/tablets handle it natively and give a
 * better camera UI — so the webcam dialog is only for non-touch devices.
 * getUserMedia also needs a secure context (https / localhost).
 */
export function shouldUseWebcamDialog(): boolean {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return false;
  }
  // Return true for desktop browsers, false for mobile devices
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
  return !isMobile;
}
