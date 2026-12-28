const FALLBACK_PREFIX = "__fallback__"

// Messages are precompiled: one without arguments is a string, the others are
// arrays such as `[["hours"], ":", ["minutes"]]`. Only the strings are marked, so
// the prefix is always at the start and never ends up inside a compiled message.
export function prefixFallbackMessages<T>(messages: T): T {
  return prefixValue(messages) as T
}

function prefixValue(value: unknown): unknown {
  if (Array.isArray(value)) return value
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, prefixValue(item)]),
    )
  }
  return typeof value === "string" ? `${FALLBACK_PREFIX}${value}` : value
}
