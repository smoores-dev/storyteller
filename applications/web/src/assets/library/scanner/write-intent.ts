import { resolve } from "node:path"

// ttl prevents leaked entries if a write fails without cleanup
const DEFAULT_TTL_MS = 60_000
const SETTLE_MS = 2_000
const REFRESH_MS = 30_000

type Entry = {
  timer: NodeJS.Timeout
}

declare global {
  // eslint-disable-next-line no-var
  var writeIntentPending: Map<string, Entry> | undefined
}

const pending = globalThis.writeIntentPending ?? new Map<string, Entry>()
if (!globalThis.writeIntentPending) {
  globalThis.writeIntentPending = pending
}

function toKey(filepath: string): string {
  return resolve(filepath)
}

export function suppressPrefix(filepath: string, ttlMs = DEFAULT_TTL_MS) {
  const key = toKey(filepath)
  const existing = pending.get(key)
  if (existing) {
    clearTimeout(existing.timer)
  }

  const timer = setTimeout(() => {
    pending.delete(key)
  }, ttlMs)

  timer.unref()
  pending.set(key, { timer })
}

export function releasePrefixAfterSettle(filepath: string) {
  if (!pending.has(toKey(filepath))) return

  suppressPrefix(filepath, SETTLE_MS)
}

export function holdSuppression(filepaths: string[] = []) {
  const held = new Set<string>()
  function add(...added: string[]) {
    for (const filepath of added) {
      held.add(filepath)
      suppressPrefix(filepath)
    }
  }
  add(...filepaths)

  const timer = setInterval(() => {
    add(...held)
  }, REFRESH_MS)
  timer.unref()

  return {
    add,
    [Symbol.dispose]() {
      clearInterval(timer)
      for (const filepath of held) releasePrefixAfterSettle(filepath)
    },
  }
}

export function isSuppressed(filepath: string): boolean {
  const key = toKey(filepath)

  if (pending.has(key)) {
    return true
  }

  for (const suppressed of pending.keys()) {
    if (key.startsWith(suppressed + "/")) {
      return true
    }
    if (key.startsWith(suppressed + "\\")) {
      return true
    }
  }

  return false
}
