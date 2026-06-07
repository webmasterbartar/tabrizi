/** پاسخ API را به آرایه امن تبدیل می‌کند (جلوگیری از prices.filter is not a function) */
export function ensureArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value != null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['data', 'items', 'results', 'prices', 'instruments']) {
      const nested = record[key];
      if (Array.isArray(nested)) return nested as T[];
    }
  }
  return [];
}
