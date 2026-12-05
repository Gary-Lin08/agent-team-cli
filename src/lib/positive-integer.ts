export function requirePositiveInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`${label} 必须是正整数`);
  }
  return value;
}

export function parsePositiveInt(
  value: string | undefined,
  fallback: number,
  label: string,
): number {
  const number = value === undefined
    ? fallback
    : /^\d+$/.test(value)
      ? Number(value)
      : NaN;
  return requirePositiveInteger(number, label);
}
