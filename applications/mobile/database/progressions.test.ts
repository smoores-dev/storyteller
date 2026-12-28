import Database, { type Database as SqliteDatabase } from "better-sqlite3"
import {
  CamelCasePlugin,
  Kysely,
  ParseJSONResultsPlugin,
  SqliteDialect,
} from "kysely"
import { afterEach, expect, test, vi } from "vitest"

import { up } from "@/migrations/1798345178337_add_progress_sync"
import { type ReadiumLocator } from "@/modules/readium/src/Readium.types"
import { type UUID } from "@/uuid"

import { type DB } from "./schema"

const mocks = vi.hoisted(() => ({ db: undefined as unknown }))

vi.mock("@/database/db", () => ({
  get db() {
    return mocks.db
  },
}))

const {
  backfillProgression,
  confirmProgression,
  getProgression,
  getProgressionBookUuids,
  updateProgressionPosition,
  upsertProgression,
} = await import("./progressions")
const { applyBookPosition, updateBookPosition } = await import("./positions")

const bookUuid = "11111111-1111-4111-8111-111111111111" as UUID
const otherBookUuid = "22222222-2222-4222-8222-222222222222" as UUID

const contexts: { db: Kysely<DB>; sqlite: SqliteDatabase }[] = []

afterEach(async () => {
  for (const { db } of contexts.splice(0)) {
    await db.destroy()
  }
})

async function setup() {
  const sqlite = new Database(":memory:")
  sqlite.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE book (uuid text PRIMARY KEY);
    CREATE TABLE position (
      uuid text PRIMARY KEY,
      locator text NOT NULL,
      timestamp integer NOT NULL,
      book_uuid text NOT NULL UNIQUE REFERENCES book(uuid) ON DELETE CASCADE,
      created_at text NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at text NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `)
  const db = new Kysely<DB>({
    dialect: new SqliteDialect({ database: sqlite }),
    plugins: [
      new CamelCasePlugin(),
      new ParseJSONResultsPlugin({ objectStrategy: "create" }),
    ],
  })
  contexts.push({ db, sqlite })
  mocks.db = db
  await up(db)
  return { db, sqlite }
}

function insertBook(sqlite: SqliteDatabase, uuid: UUID) {
  sqlite.prepare("INSERT INTO book (uuid) VALUES (?)").run(uuid)
}

function insertPosition(
  sqlite: SqliteDatabase,
  uuid: UUID,
  locator: ReadiumLocator,
  timestamp: number,
) {
  sqlite
    .prepare(
      "INSERT INTO position (uuid, book_uuid, locator, timestamp) VALUES (?, ?, ?, ?)",
    )
    .run(`${uuid}-position`, uuid, JSON.stringify(locator), timestamp)
}

function locator(
  totalProgression: number,
  charOffset?: number,
): ReadiumLocator {
  return {
    href: "OPS/chapter.xhtml",
    type: "application/xhtml+xml",
    locations: {
      totalProgression,
      ...(charOffset === undefined ? {} : { charOffset }),
    },
  }
}

test("migrates a composite key and upserts each format independently", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)

  await upsertProgression(
    {
      bookUuid,
      format: "ebook",
      locator: locator(0.25),
      modified: new Date(1_000).toISOString(),
      state: "unconfirmed",
      version: 1,
    },
    db,
  )
  await upsertProgression(
    {
      bookUuid,
      format: "readaloud",
      locator: locator(0.5),
      modified: new Date(2_000).toISOString(),
      state: "unconfirmed",
      version: 1,
    },
    db,
  )
  await upsertProgression(
    {
      bookUuid,
      format: "ebook",
      locator: locator(0.75),
      modified: new Date(3_000).toISOString(),
      state: "confirmed",
      version: 2,
    },
    db,
  )

  expect((await getProgression(bookUuid, "ebook", db))?.version).toBe(2)
  expect((await getProgression(bookUuid, "readaloud", db))?.version).toBe(1)
  expect(await getProgressionBookUuids(db)).toEqual([bookUuid])
})

test("backfills positions as unconfirmed with their timestamps", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)
  insertBook(sqlite, otherBookUuid)
  insertPosition(sqlite, bookUuid, locator(0.4), 1_000)
  insertPosition(sqlite, otherBookUuid, locator(0), 2_000)

  const real = await backfillProgression(bookUuid, "ebook", { tr: db })
  const start = await backfillProgression(otherBookUuid, "ebook", { tr: db })

  expect(real).toMatchObject({
    state: "unconfirmed",
    version: 1,
    modified: new Date(1_000).toISOString(),
  })
  expect(start).toMatchObject({
    state: "unconfirmed",
    version: 1,
    modified: new Date(2_000).toISOString(),
  })

  sqlite
    .prepare(
      "UPDATE position SET locator = ?, timestamp = ? WHERE book_uuid = ?",
    )
    .run(JSON.stringify(locator(0.9)), 3_000, otherBookUuid)
  expect(await backfillProgression(otherBookUuid, "ebook", { tr: db })).toEqual(
    start,
  )
})

test("advances versions and modified values", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)
  insertPosition(sqlite, bookUuid, locator(0.4), 1_000)

  const updated = await updateProgressionPosition(
    bookUuid,
    "ebook",
    locator(0.5),
    1_000,
    db,
  )
  const next = await updateProgressionPosition(
    bookUuid,
    "ebook",
    locator(0.6),
    1_000,
    db,
  )

  expect(updated).toMatchObject({ state: "unconfirmed", version: 2 })
  expect(next).toMatchObject({ state: "unconfirmed", version: 3 })
  expect(Date.parse(next.modified)).toBeGreaterThan(
    Date.parse(updated.modified),
  )
})

test("treats start navigation as a real edit after a pending update", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)
  insertPosition(sqlite, bookUuid, locator(0.4), 1_000)

  await updateProgressionPosition(bookUuid, "ebook", locator(0.5), 1_000, db)
  const afterStart = await updateProgressionPosition(
    bookUuid,
    "ebook",
    locator(0),
    2_000,
    db,
  )
  expect(afterStart).toMatchObject({
    state: "unconfirmed",
    version: 3,
  })
})

test("treats start navigation as a real edit after a confirmed update", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)

  await upsertProgression(
    {
      bookUuid,
      format: "ebook",
      locator: locator(0.5),
      modified: new Date(1_000).toISOString(),
      state: "confirmed",
      version: 4,
    },
    db,
  )

  const updated = await updateProgressionPosition(
    bookUuid,
    "ebook",
    locator(0),
    2_000,
    db,
  )
  expect(updated).toMatchObject({ state: "unconfirmed", version: 5 })
})

test("confirms only the version that was uploaded", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)

  await upsertProgression(
    {
      bookUuid,
      format: "ebook",
      locator: locator(0.25),
      modified: new Date(1_000).toISOString(),
      state: "unconfirmed",
      version: 1,
    },
    db,
  )
  expect((await confirmProgression(bookUuid, "ebook", 1, db))?.state).toBe(
    "confirmed",
  )

  await upsertProgression(
    {
      bookUuid,
      format: "ebook",
      locator: locator(0.5),
      modified: new Date(2_000).toISOString(),
      state: "unconfirmed",
      version: 2,
    },
    db,
  )
  expect(await confirmProgression(bookUuid, "ebook", 1, db)).toBeUndefined()
  expect(await getProgression(bookUuid, "ebook", db)).toMatchObject({
    version: 2,
    state: "unconfirmed",
  })
})

test("does not create a sync record for an unmatched position update", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)

  await updateBookPosition(bookUuid, "ebook", {
    locator: JSON.stringify(locator(0.5)),
    timestamp: 1_000,
  })

  expect(await getProgression(bookUuid, "ebook", db)).toBeUndefined()
})

test("applies a newer document without creating an unconfirmed edit", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)
  insertPosition(sqlite, bookUuid, locator(0.4), 1_000)
  await upsertProgression(
    {
      bookUuid,
      format: "ebook",
      locator: locator(0.4),
      modified: new Date(1_000).toISOString(),
      state: "unconfirmed",
      version: 1,
    },
    db,
  )

  const applied = await applyBookPosition({
    bookUuid,
    format: "ebook",
    locator: locator(0.8, 42),
    modified: new Date(2_000).toISOString(),
    expectedVersion: 1,
  })

  expect(applied).toMatchObject({
    state: "confirmed",
    version: 2,
    modified: new Date(2_000).toISOString(),
  })
  const position = await db
    .selectFrom("position")
    .select(["locator", "timestamp"])
    .where("bookUuid", "=", bookUuid)
    .executeTakeFirstOrThrow()
  expect(position.timestamp).toBe(2_000)
  expect(position.locator.locations?.charOffset).toBe(42)
})

test("inserts a missing position when applying server progress", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)

  const applied = await applyBookPosition({
    bookUuid,
    format: "audiobook",
    locator: {
      href: "Audio/one.mp3",
      type: "audio/mpeg",
      locations: { fragments: ["t=4"] },
    },
    modified: new Date(2_000).toISOString(),
    expectedVersion: 0,
  })

  expect(applied?.state).toBe("confirmed")
  expect(
    await db
      .selectFrom("position")
      .select(["locator", "timestamp"])
      .where("bookUuid", "=", bookUuid)
      .executeTakeFirstOrThrow(),
  ).toMatchObject({ timestamp: 2_000 })
})

test("applies over a start position when no progression record exists", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)
  insertPosition(sqlite, bookUuid, locator(0), 9_000)

  const applied = await applyBookPosition({
    bookUuid,
    format: "ebook",
    locator: locator(0.8),
    modified: new Date(2_000).toISOString(),
    expectedVersion: 0,
  })

  expect(applied?.state).toBe("confirmed")
  expect(
    await db
      .selectFrom("position")
      .select("timestamp")
      .where("bookUuid", "=", bookUuid)
      .executeTakeFirstOrThrow(),
  ).toMatchObject({ timestamp: 2_000 })
})

test("can update only the per-format record for audio-only Readaloud", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)
  insertPosition(sqlite, bookUuid, locator(0.4), 1_000)
  await upsertProgression(
    {
      bookUuid,
      format: "readaloud",
      locator: locator(0.4),
      modified: new Date(1_000).toISOString(),
      state: "unconfirmed",
      version: 1,
    },
    db,
  )
  const audioLocator = {
    href: "Audio/one.mp3",
    type: "audio/mpeg",
    locations: { fragments: ["t=12"] },
  }

  const applied = await applyBookPosition({
    bookUuid,
    format: "readaloud",
    locator: audioLocator,
    modified: new Date(2_000).toISOString(),
    expectedVersion: 1,
    updatePosition: false,
  })

  expect(applied).toMatchObject({
    state: "confirmed",
    locator: audioLocator,
  })
  expect(
    await db
      .selectFrom("position")
      .select(["locator", "timestamp"])
      .where("bookUuid", "=", bookUuid)
      .executeTakeFirstOrThrow(),
  ).toMatchObject({ timestamp: 1_000, locator: locator(0.4) })
})

test("rejects older documents and edits made during a fetch", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)
  insertPosition(sqlite, bookUuid, locator(0.4), 1_000)
  await upsertProgression(
    {
      bookUuid,
      format: "ebook",
      locator: locator(0.4),
      modified: new Date(2_000).toISOString(),
      state: "unconfirmed",
      version: 1,
    },
    db,
  )

  expect(
    await applyBookPosition({
      bookUuid,
      format: "ebook",
      locator: locator(0.8),
      modified: new Date(1_000).toISOString(),
      expectedVersion: 1,
    }),
  ).toBeUndefined()
  expect(
    await applyBookPosition({
      bookUuid,
      format: "ebook",
      locator: locator(0.8),
      modified: new Date(3_000).toISOString(),
      expectedVersion: 0,
    }),
  ).toBeUndefined()
  expect(await getProgression(bookUuid, "ebook", db)).toMatchObject({
    version: 1,
    state: "unconfirmed",
  })
})

test("updates the reader position and its per-format record together", async () => {
  const { db, sqlite } = await setup()
  insertBook(sqlite, bookUuid)
  insertPosition(sqlite, bookUuid, locator(0.4), 1_000)

  await updateBookPosition(bookUuid, "ebook", {
    locator: JSON.stringify(locator(0.8)),
    timestamp: 2_000,
  })

  const position = await db
    .selectFrom("position")
    .select(["locator", "timestamp"])
    .where("bookUuid", "=", bookUuid)
    .executeTakeFirstOrThrow()
  expect(position.timestamp).toBe(2_000)
  expect(position.locator.locations?.totalProgression).toBe(0.8)
  expect(await getProgression(bookUuid, "ebook", db)).toMatchObject({
    state: "unconfirmed",
    version: 2,
  })
})
