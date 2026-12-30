export function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!isObject(a) || !isObject(b)) return false;

  const ak = Object.keys(a).sort();
  const bk = Object.keys(b).sort();
  if (ak.length !== bk.length) return false;

  for (let i = 0; i < ak.length; i++) {
    const key = ak[i]!;
    if (key !== bk[i] || !deepEqual(a[key], b[key])) return false;
  }
  return true;
}

export function deepMerge<T extends Record<string, any>>(
  base: T,
  override: Record<string, any> | undefined
): T {
  if (!isObject(base)) return (override === undefined ? base : override) as T;
  if (!isObject(override)) return base;

  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(override)) {
    const vBase = out[key];
    const vOverride = override[key];
    if (isObject(vBase) && isObject(vOverride)) {
      out[key] = deepMerge(vBase, vOverride);
    } else if (vOverride !== undefined && vOverride !== null) {
      out[key] = vOverride;
    } else {
      out[key] = vBase;
    }
  }
  return out as T;
}
