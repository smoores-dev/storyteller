import { type Insertable, type Updateable } from "kysely"

import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { type UUID, randomUUID } from "@/uuid"

import { db } from "./db"
import {
  getProgression,
  updateProgressionPosition,
  upsertProgression,
  type ProgressionRecord,
} from "./progressions"
import { type DB, type ProgressFormat } from "./schema"

export type NewPosition = Omit<Insertable<DB["position"]>, "locator"> & {
  locator: string
}
export type PositionUpdate = Omit<
  Updateable<DB["position"]>,
  "locator" | "timestamp"
> & {
  locator: string
  timestamp: number
}

export async function updateBookPosition(
  bookUuid: UUID,
  format: ProgressFormat,
  update: PositionUpdate,
) {
  return await db.transaction().execute(async (tr) => {
    const result = await tr
      .updateTable("position")
      .set(update as unknown as Insertable<DB["position"]>)
      .where("bookUuid", "=", bookUuid)
      .execute()

    if (result.some((row) => row.numUpdatedRows > 0n)) {
      await updateProgressionPosition(
        bookUuid,
        format,
        JSON.parse(update.locator) as ReadiumLocator,
        update.timestamp,
        tr,
      )
    }

    return result
  })
}

export async function applyBookPosition({
  bookUuid,
  format,
  locator,
  modified,
  expectedVersion,
  updatePosition = true,
}: {
  bookUuid: UUID
  format: ProgressFormat
  locator: ReadiumLocator
  modified: string
  expectedVersion: number
  updatePosition?: boolean
}): Promise<ProgressionRecord | undefined> {
  const timestamp = Date.parse(modified)
  if (!Number.isFinite(timestamp)) return undefined

  return await db.transaction().execute(async (tr) => {
    const current = await getProgression(bookUuid, format, tr)
    if ((current?.version ?? 0) !== expectedVersion) return undefined
    if (current && Date.parse(current.modified) >= timestamp) {
      return undefined
    }

    const applied = await upsertProgression(
      {
        bookUuid,
        format,
        locator,
        modified,
        state: "confirmed",
        version: (current?.version ?? 0) + 1,
      },
      tr,
    )

    if (updatePosition) {
      await tr
        .insertInto("position")
        .values({
          uuid: randomUUID(),
          bookUuid,
          locator: JSON.stringify(locator) as unknown as ReadiumLocator,
          timestamp,
        })
        .onConflict((oc) =>
          oc.columns(["bookUuid"]).doUpdateSet((eb) => ({
            locator: eb.ref("excluded.locator"),
            timestamp: eb.ref("excluded.timestamp"),
          })),
        )
        .execute()
    }

    return applied
  })
}

export async function getBookPosition(bookUuid: UUID) {
  return await db
    .selectFrom("position")
    .selectAll()
    .where("bookUuid", "=", bookUuid)
    .executeTakeFirst()
}

export async function getPositions() {
  return await db.selectFrom("position").selectAll().execute()
}

export async function getDownloadedPositions() {
  return await db
    .selectFrom("position")
    .selectAll("position")
    .innerJoin("book", "book.uuid", "position.bookUuid")
    .select(["book.serverUuid"])
    .leftJoin("ebook", "book.uuid", "ebook.bookUuid")
    .leftJoin("audiobook", "book.uuid", "audiobook.bookUuid")
    .leftJoin("readaloud", "book.uuid", "readaloud.bookUuid")
    .where("book.serverUuid", "is not", null)
    .where((eb) =>
      eb.or([
        eb("ebook.downloadStatus", "=", "DOWNLOADED"),
        eb("audiobook.downloadStatus", "=", "DOWNLOADED"),
        eb("readaloud.downloadStatus", "=", "DOWNLOADED"),
      ]),
    )
    .execute()
}
