/**
 * True when a live in-browser camera preview should be used instead of the
 * `<input capture>` attribute. Desktop browsers ignore `capture` (they just
 * open the file picker), while phones/tablets handle it natively and give a
 * better camera UI — so the webcam dialog is only for non-touch devices.
 * getUserMedia also needs a secure context (https / localhost).
 */
export const shouldUseWebcamDialog = (): boolean =>
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices?.getUserMedia &&
  window.isSecureContext &&
  !window.matchMedia?.('(pointer: coarse)').matches;
