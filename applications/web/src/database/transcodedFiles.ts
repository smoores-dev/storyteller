import { type Selectable } from "kysely"

import { emissionFilestem } from "@storyteller/align/process"

import { type UUID } from "@/uuid"

import { db } from "./connection"
import { type DB } from "./schema"

export type TranscodedFile = Selectable<DB["transcodedFile"]>

export type TranscodedFileRecord = Pick<
  TranscodedFile,
  | "filepath"
  | "sourceFilepath"
  | "audioHash"
  | "sourceHash"
  | "codec"
  | "bitrate"
>

export async function getTranscodedFiles(
  audiobookUuid: UUID,
): Promise<Map<string, TranscodedFile>> {
  const rows = await db
    .selectFrom("transcodedFile")
    .selectAll()
    .where("audiobookUuid", "=", audiobookUuid)
    .execute()

  return new Map(rows.map((row) => [row.filepath, row]))
}

export async function recordTranscodedFiles(
  audiobookUuid: UUID,
  records: TranscodedFileRecord[],
  supersededFilepaths: string[] = [],
): Promise<void> {
  await db.transaction().execute(async (tr) => {
    for (const filepath of supersededFilepaths) {
      await tr
        .deleteFrom("transcodedFile")
        .where("audiobookUuid", "=", audiobookUuid)
        .where("filepath", "=", filepath)
        .execute()
    }

    for (const record of records) {
      await tr
        .insertInto("transcodedFile")
        .values({ ...record, audiobookUuid })
        .onConflict((oc) =>
          oc.columns(["audiobookUuid", "filepath"]).doUpdateSet({
            sourceFilepath: record.sourceFilepath,
            audioHash: record.audioHash,
            sourceHash: record.sourceHash,
            codec: record.codec,
            bitrate: record.bitrate,
          }),
        )
        .execute()
    }
  })
}

export async function getTranscodedFilesWithSuffix(
  suffix: string,
  bookUuid?: UUID,
) {
  const rows = await db
    .selectFrom("transcodedFile")
    .innerJoin("audiobook", "audiobook.uuid", "transcodedFile.audiobookUuid")
    .select([
      "transcodedFile.uuid",
      "transcodedFile.filepath",
      "transcodedFile.sourceFilepath",
      "audiobook.bookUuid",
      "audiobook.filepath as audiobookDir",
    ])
    .$if(bookUuid !== undefined, (qb) =>
      qb.where("audiobook.bookUuid", "=", bookUuid as UUID),
    )
    .execute()

  return rows.filter(
    ({ filepath, sourceFilepath }) =>
      sourceFilepath !== null &&
      `${emissionFilestem(sourceFilepath)}${suffix}` ===
        emissionFilestem(filepath),
  )
}

export async function updateTranscodedFilepath(
  uuid: UUID,
  filepath: string,
): Promise<void> {
  await db
    .updateTable("transcodedFile")
    .set({ filepath })
    .where("uuid", "=", uuid)
    .execute()
}
