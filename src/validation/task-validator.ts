export type ValidationResult =
  | { ok: true; normalizedTask: string }
  | {
      ok: false;
      reason: "too_short" | "placeholder" | "quit_key" | "ambiguous";
      hint: string;
    };

const PLACEHOLDER_PATTERN = /^(q|quit|exit|test|hi|hello)$/i;
const QUIT_KEY_PATTERN = /^(q|quit|exit)$/i;
const PUNCTUATION_ONLY_PATTERN = /^[\s\p{P}\p{S}]+$/u;

export function validateUserTask(raw: string): ValidationResult {
  const normalized = raw.trim();

  if (!normalized || PUNCTUATION_ONLY_PATTERN.test(normalized)) {
    return {
      ok: false,
      reason: "ambiguous",
      hint: normalized || raw,
    };
  }

  if (normalized.length < 3) {
    return {
      ok: false,
      reason: "too_short",
      hint: normalized,
    };
  }

  if (PLACEHOLDER_PATTERN.test(normalized)) {
    return {
      ok: false,
      reason: QUIT_KEY_PATTERN.test(normalized) ? "quit_key" : "placeholder",
      hint: normalized,
    };
  }

  return { ok: true, normalizedTask: normalized };
}
