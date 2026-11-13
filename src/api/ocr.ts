/** Client for the backend's OCR helpers (Google Cloud Vision / Translation proxies). */
import api from './axios';

const extract = <T>(res: { data: unknown }): T => {
  const d = res.data;
  return (d && typeof d === 'object' && 'data' in d ? (d as { data: T }).data : d) as T;
};

/** Sends an image to the backend's Vision proxy and returns the recognized text (images only, max 10MB). */
export const recognizeText = async (image: File): Promise<string> => {
  const formData = new FormData();
  formData.append('image', image);
  const res = await api.post('/ocr/extract-text', formData);
  return extract<{ text?: string }>(res)?.text ?? '';
};

/**
 * Phonetic Arabic → Latin transliteration (not translation) for names printed
 * only in Arabic. The service returns lowercase, so the result is title-cased
 * for use in a Name field.
 */
export const romanizeText = async (text: string): Promise<string> => {
  const res = await api.post('/ocr/romanize', { text });
  const romanized = extract<{ romanizedText?: string }>(res)?.romanizedText ?? text;
  return romanized
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
};
