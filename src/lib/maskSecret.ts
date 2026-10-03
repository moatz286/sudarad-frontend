/** Keeps a recognisable head and tail so two tokens can be told apart, hides the rest. */
export const maskSecret = (value: string) =>
  value.length <= 20 ? '•'.repeat(value.length) : `${value.slice(0, 14)}${'•'.repeat(16)}${value.slice(-6)}`;
