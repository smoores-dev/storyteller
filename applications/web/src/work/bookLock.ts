import { db } from "@/database/connection"
import { type UUID } from "@/uuid"

declare global {
  // variables declared with const/let cannot be added to the global scope
  /* eslint-disable no-var */
  var lockedBooks: Set<UUID> | undefined
  var wakeJobQueue: (() => void) | undefined
  /* eslint-enable no-var */
}

const lockedBooks = (globalThis.lockedBooks ??= new Set<UUID>())

export function isBookLocked(bookUuid: UUID | null): boolean {
  return bookUuid !== null && lockedBooks.has(bookUuid)
}

async function hasRunningJob(bookUuid: UUID): Promise<boolean> {
  const running = [...(globalThis.jobControllers?.keys() ?? [])]
  if (!running.length) return false

  const row = await db
    .selectFrom("job")
    .select("uuid")
    .where("bookUuid", "=", bookUuid)
    .where("uuid", "in", running)
    .executeTakeFirst()

  return row !== undefined
}

export async function withIdleBook<T>(
  bookUuid: UUID,
  run: () => Promise<T>,
): Promise<{ busy: true } | { busy: false; result: T }> {
  if (lockedBooks.has(bookUuid)) return { busy: true }

  lockedBooks.add(bookUuid)
  try {
    if (await hasRunningJob(bookUuid)) return { busy: true }
    return { busy: false, result: await run() }
  } finally {
    lockedBooks.delete(bookUuid)
    globalThis.wakeJobQueue?.()
  }
}
