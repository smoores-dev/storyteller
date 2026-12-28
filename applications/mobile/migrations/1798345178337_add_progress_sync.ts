import { type Kysely, sql } from "kysely"

import { type DB } from "@/database/schema"

export async function up(db: Kysely<DB>): Promise<void> {
  await db.schema
    .createTable("progressions")
    .addColumn("bookUuid", "text", (col) =>
      col.notNull().references("book.uuid").onDelete("cascade"),
    )
    .addColumn("format", "text", (col) => col.notNull())
    .addColumn("locator", "text", (col) => col.notNull())
    .addColumn("modified", "text", (col) => col.notNull())
    .addColumn("state", "text", (col) => col.notNull().defaultTo("unconfirmed"))
    .addColumn("version", "integer", (col) => col.notNull().defaultTo(0))
    .addColumn("createdAt", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addColumn("updatedAt", "text", (col) =>
      col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`),
    )
    .addPrimaryKeyConstraint("progressions_pkey", ["bookUuid", "format"])
    .execute()

  await sql`CREATE TRIGGER progressions_trigger AFTER
UPDATE ON progressions FOR EACH ROW BEGIN
UPDATE progressions
SET
  updated_at = CURRENT_TIMESTAMP
WHERE
  book_uuid = OLD.book_uuid AND format = OLD.format;
END;
`.execute(db)
}

export async function down(db: Kysely<DB>): Promise<void> {
  await db.schema.dropTable("progressions").ifExists().execute()
}
