type DecimalLike = { toString(): string } | null | undefined;

export function decimalToString(value: DecimalLike): string {
  if (value == null) return '0';
  return value.toString();
}

export function decimalToNumber(value: DecimalLike): number {
  return Number(decimalToString(value));
}
