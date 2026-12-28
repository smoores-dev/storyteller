import { type Kysely } from "kysely"

import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

import { db } from "./db"
import { type DB, type ProgressFormat } from "./schema"

export type ProgressionRecord = {
  bookUuid: UUID
  format: ProgressFormat
  locator: ReadiumLocator
  modified: string
  state: "confirmed" | "unconfirmed"
  version: number
  createdAt: string
  updatedAt: string
}

export type ProgressionInput = Pick<
  ProgressionRecord,
  "bookUuid" | "format" | "locator" | "modified" | "state" | "version"
>

export async function getProgression(
  bookUuid: UUID,
  format: ProgressFormat,
  tr: Kysely<DB> = db,
): Promise<ProgressionRecord | undefined> {
  return await tr
    .selectFrom("progressions")
    .selectAll()
    .where("bookUuid", "=", bookUuid)
    .where("format", "=", format)
    .executeTakeFirst()
}

export async function getProgressions(
  tr: Kysely<DB> = db,
): Promise<ProgressionRecord[]> {
  return await tr.selectFrom("progressions").selectAll().execute()
}

export async function getProgressionBookUuids(
  tr: Kysely<DB> = db,
): Promise<UUID[]> {
  const records = await tr
    .selectFrom("progressions")
    .distinct()
    .select("bookUuid")
    .execute()
  return records.map(({ bookUuid }) => bookUuid)
}

export async function hasProgressionRecord(
  bookUuid: UUID,
  tr: Kysely<DB> = db,
): Promise<boolean> {
  const record = await tr
    .selectFrom("progressions")
    .select("bookUuid")
    .where("bookUuid", "=", bookUuid)
    .executeTakeFirst()
  return record !== undefined
}

export async function upsertProgression(
  record: ProgressionInput,
  tr: Kysely<DB> = db,
): Promise<ProgressionRecord> {
  await tr
    .insertInto("progressions")
    .values({
      ...record,
      locator: JSON.stringify(record.locator) as unknown as ReadiumLocator,
    })
    .onConflict((oc) =>
      oc.columns(["bookUuid", "format"]).doUpdateSet((eb) => ({
        locator: eb.ref("excluded.locator"),
        modified: eb.ref("excluded.modified"),
        state: eb.ref("excluded.state"),
        version: eb.ref("excluded.version"),
      })),
    )
    .execute()

  return (await getProgression(record.bookUuid, record.format, tr))!
}

export async function confirmProgression(
  bookUuid: UUID,
  format: ProgressFormat,
  version: number,
  tr: Kysely<DB> = db,
): Promise<ProgressionRecord | undefined> {
  const result = await tr
    .updateTable("progressions")
    .set({ state: "confirmed" })
    .where("bookUuid", "=", bookUuid)
    .where("format", "=", format)
    .where("version", "=", version)
    .execute()

  if (!result.some((row) => row.numUpdatedRows > 0n)) return undefined
  return await getProgression(bookUuid, format, tr)
}

export async function backfillProgression(
  bookUuid: UUID,
  format: ProgressFormat,
  { tr = db }: { tr?: Kysely<DB> } = {},
): Promise<ProgressionRecord | undefined> {
  const existing = await getProgression(bookUuid, format, tr)
  if (existing) return existing

  const position = await tr
    .selectFrom("position")
    .select(["locator", "timestamp"])
    .where("bookUuid", "=", bookUuid)
    .executeTakeFirst()
  if (!position) return undefined

  await tr
    .insertInto("progressions")
    .values({
      bookUuid,
      format,
      locator: JSON.stringify(position.locator) as unknown as ReadiumLocator,
      modified: new Date(position.timestamp).toISOString(),
      state: "unconfirmed",
      version: 1,
    })
    .onConflict((oc) => oc.doNothing())
    .execute()

  return await getProgression(bookUuid, format, tr)
}

function nextModified(previous: string, timestamp: number): string {
  return new Date(Math.max(timestamp, Date.parse(previous) + 1)).toISOString()
}

export async function updateProgressionPosition(
  bookUuid: UUID,
  format: ProgressFormat,
  locator: ReadiumLocator,
  timestamp: number,
  tr: Kysely<DB> = db,
): Promise<ProgressionRecord> {
  const existing =
    (await getProgression(bookUuid, format, tr)) ??
    (await backfillProgression(bookUuid, format, { tr }))
  if (!existing) {
    return await upsertProgression(
      {
        bookUuid,
        format,
        locator,
        modified: new Date(timestamp).toISOString(),
        state: "unconfirmed",
        version: 1,
      },
      tr,
    )
  }

  return await upsertProgression(
    {
      bookUuid,
      format,
      locator,
      modified: nextModified(existing.modified, timestamp),
      state: "unconfirmed",
      version: existing.version + 1,
    },
    tr,
  )
}
