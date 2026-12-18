import { type Selectable, sql } from "kysely"
import { jsonObjectFrom } from "kysely/helpers/sqlite"

import { type JobEvent, JobEvents } from "@/jobEvents"
import { type JobListFilter, jobListStatuses } from "@/jobList"
import {
  ACTIVE_JOB_STATUSES,
  type JobStatus,
  type JobType,
} from "@/jobStatuses"
import { type AlignmentGrade } from "@/shelves"
import type { UUID } from "@/uuid"
import type { RestartMode } from "@/work/distributor"
import type { JobStats } from "@/work/jobStats"
import {
  type RunConfig,
  RunConfigSchema,
  type RunConfigSummary,
  summarizeRunConfig,
} from "@/work/runConfig"
import type { Stage } from "@/work/stages"
import type { TranscodeJobConfig } from "@/work/transcodeConfig"
import type { FileUpdateConfig } from "@/writeToFiles/queue"

import { db } from "./connection"
import { type DB } from "./schema"

type JobRow = Selectable<DB["job"]>

export type Job = JobRow

export type DisplayJob = Omit<Job, "config"> & {
  config: RunConfigSummary | null
  bookTitle: string | null
  alignmentGrade: AlignmentGrade | null
  // alignmentScore: number | null
  alignmentReportUuid: UUID | null
  alignmentSentenceCoverage: number | null
  alignmentAudioCoverage: number | null
}

export function toDisplayJob(
  job: Job,
  bookTitle: string | null = null,
  alignment?: {
    grade: AlignmentGrade | null
    score: number | null
    sentenceCoverage: number | null
    audioCoverage: number | null
    reportUuid: UUID | null
    hasReport: boolean
  },
): DisplayJob {
  return {
    ...job,
    config: summarizeRunConfig(job.config),
    bookTitle,
    alignmentGrade: alignment?.grade ?? null,
    // alignmentScore: alignment?.score ?? null,
    alignmentSentenceCoverage: alignment?.sentenceCoverage ?? null,
    alignmentAudioCoverage: alignment?.audioCoverage ?? null,
    alignmentReportUuid: alignment?.reportUuid ?? null,
  }
}

export type NewJob = {
  type: JobType
  bookUuid: UUID
  restart: RestartMode
  config: RunConfig | TranscodeJobConfig | FileUpdateConfig | null
  position: number
}

export type JobUpdate = Partial<{
  status: JobStatus
  stage: Stage | null
  progress: number
  error: string | null
  startedAt: string | null
  finishedAt: string | null
  position: number
  stats: JobStats
}>

function emit(event: JobEvent) {
  JobEvents.emit("message", event)
}

export async function createJob(job: NewJob): Promise<DisplayJob> {
  const row = await db
    .insertInto("job")
    .values({
      type: job.type,
      bookUuid: job.bookUuid,
      restart: job.restart || null,
      config: job.config
        ? JSON.stringify(
            job.type === "book_align"
              ? RunConfigSchema.parse(job.config)
              : job.config,
          )
        : null,
      position: job.position,
      status: "QUEUED",
    })
    .returning("uuid")
    .executeTakeFirstOrThrow()

  const createdJob = await getDisplayJob(row.uuid)
  if (!createdJob) {
    throw new Error("Job not found")
  }
  emit({ type: "jobCreated", jobUuid: row.uuid, payload: createdJob })
  return createdJob
}

export async function mergeFileUpdateJob(
  bookUuid: UUID,
  merge: (existing: unknown) => FileUpdateConfig,
): Promise<void> {
  const existing = await db.transaction().execute(async (tr) => {
    const row = await tr
      .selectFrom("job")
      .select(["uuid", "config"])
      .where("bookUuid", "=", bookUuid)
      .where("type", "=", "book_update_files")
      .where("status", "in", ["QUEUED", "PAUSED", "ERROR"])
      .orderBy("createdAt", "desc")
      .executeTakeFirst()
    if (!row) return null

    await tr
      .updateTable("job")
      .set({
        config: JSON.stringify(merge(row.config)),
        status: "QUEUED",
        error: null,
        finishedAt: null,
      })
      .where("uuid", "=", row.uuid)
      .execute()
    return row.uuid
  })

  if (existing) {
    const payload = await getDisplayJob(existing)
    if (payload) emit({ type: "jobUpdated", jobUuid: existing, payload })
    return
  }

  await createJob({
    type: "book_update_files",
    bookUuid,
    restart: false,
    config: merge(null),
    position: 0,
  })
}

export async function clearPendingRename(bookUuid: UUID): Promise<void> {
  await db
    .updateTable("job")
    .set({ config: sql`json_set(config, '$.previousTitle', null)` })
    .where("bookUuid", "=", bookUuid)
    .where("type", "=", "book_update_files")
    .where("status", "!=", "RUNNING")
    .execute()
}

export async function deleteJob(uuid: UUID): Promise<void> {
  await db.deleteFrom("job").where("uuid", "=", uuid).execute()
  emit({ type: "jobDeleted", jobUuid: uuid, payload: undefined })
}

export async function replaceTranscodeSuffix(
  from: string,
  to: string,
): Promise<UUID[]> {
  return await db.transaction().execute(async (tr) => {
    const jobs = await tr
      .selectFrom("job")
      .select(["uuid", "bookUuid", "config"])
      .where("type", "=", "book_transcode")
      .where("status", "in", ACTIVE_JOB_STATUSES)
      .execute()

    const bookUuids: UUID[] = []
    for (const { uuid, bookUuid, config } of jobs) {
      if (!config || !("suffix" in config) || config.suffix !== from) continue
      await tr
        .updateTable("job")
        .set({ config: JSON.stringify({ ...config, suffix: to }) })
        .where("uuid", "=", uuid)
        .execute()
      if (bookUuid) bookUuids.push(bookUuid)
    }
    return bookUuids
  })
}

export async function getJob(uuid: UUID): Promise<Job | null> {
  const row = await db
    .selectFrom("job")
    .selectAll()
    .where("uuid", "=", uuid)
    .limit(1)
    .executeTakeFirst()

  return row ?? null
}

export async function getJobs(filter?: {
  statuses?: readonly JobStatus[]
}): Promise<Job[]> {
  let query = db.selectFrom("job").selectAll()
  if (filter?.statuses?.length) {
    query = query.where("status", "in", filter.statuses)
  }
  const rows = await query
    .orderBy("position", "asc")
    .orderBy("createdAt", "asc")
    .execute()

  return rows
}

function getDisplayJobBase() {
  return db
    .selectFrom("job")
    .leftJoin("book", "book.uuid", "job.bookUuid")
    .selectAll("job")
    .select("book.title as bookTitle")
    .select((eb) =>
      jsonObjectFrom(
        eb
          .selectFrom("alignmentReport")
          .select((eb) => [
            "uuid",
            "grade",
            "sentenceCoverage",
            "audioCoverage",
            eb
              .case()
              .when("report", "is not", null)
              .then(true)
              .else(false)
              .end()
              .as("hasReport"),
          ])
          .whereRef("alignmentReport.jobUuid", "=", "job.uuid")
          .orderBy("createdAt", "desc"),
      ).as("alignment"),
    )
}

export async function getDisplayJob(uuid: UUID): Promise<DisplayJob | null> {
  const row = await getDisplayJobBase()
    .where("job.uuid", "=", uuid)
    .executeTakeFirst()
  if (!row) {
    return null
  }
  const { bookTitle, alignment, ...job } = row
  return toDisplayJob(job, bookTitle ?? null, {
    grade: alignment?.grade ?? null,
    sentenceCoverage: alignment?.sentenceCoverage ?? null,
    audioCoverage: alignment?.audioCoverage ?? null,
    reportUuid: alignment?.hasReport ? (alignment.uuid ?? null) : null,
    hasReport: alignment?.hasReport ?? false,
    score: null,
  })
}

export async function getDisplayJobs(
  filter?: JobListFilter,
): Promise<DisplayJob[]> {
  let query = getDisplayJobBase()

  const statuses = jobListStatuses(filter)
  if (statuses) {
    query = query.where("job.status", "in", statuses)
  }
  if (filter?.jobType) {
    query = query.where("job.type", "=", filter.jobType)
  } else {
    query = query.where((eb) =>
      eb.or([
        eb("job.type", "!=", "book_update_files"),
        eb("job.status", "=", "ERROR"),
      ]),
    )
  }
  if (filter?.bookUuid) {
    query = query.where("job.bookUuid", "=", filter.bookUuid)
  }
  if (filter?.search) {
    query = query.where("book.title", "like", `%${filter.search}%`)
  }

  const order = filter?.order ?? "asc"
  if (filter?.sort === "title") {
    query = query.orderBy("book.title", order)
  } else if (filter?.sort === "status") {
    query = query.orderBy("job.status", order)
  } else if (filter?.sort === "finishedAt") {
    query = query.orderBy("job.finishedAt", order)
  } else {
    query = query.orderBy("job.position", "asc")
  }
  query = query.orderBy("job.createdAt", "asc").orderBy("job.uuid", "asc")

  const limit = filter?.limit
  const offset = filter?.offset
  const rows = await query
    .$if(limit !== undefined, (qb) => qb.limit(limit ?? 0))
    .$if(offset !== undefined, (qb) => qb.offset(offset ?? 0))
    .execute()

  return rows.map(({ bookTitle, alignment, ...row }) =>
    toDisplayJob(row, bookTitle ?? null, {
      grade: alignment?.grade ?? null,
      score: null,
      sentenceCoverage: alignment?.sentenceCoverage ?? null,
      audioCoverage: alignment?.audioCoverage ?? null,
      reportUuid: alignment?.hasReport ? (alignment.uuid ?? null) : null,
      hasReport: alignment?.hasReport ?? false,
    }),
  )
}

export async function getActiveJobForBook(
  bookUuid: UUID,
  type?: JobType,
): Promise<DisplayJob | null> {
  let query = db
    .selectFrom("job")
    .select("uuid")
    .where("bookUuid", "=", bookUuid)
    .where("status", "in", ACTIVE_JOB_STATUSES)
  if (type) {
    query = query.where("type", "=", type)
  }
  const row = await query
    .orderBy("createdAt", "desc")
    .limit(1)
    .executeTakeFirst()

  if (!row) {
    return null
  }

  const job = await getDisplayJob(row.uuid)
  if (!job) {
    return null
  }

  return job
}

export async function getBlockingJobForBook(
  job: Pick<Job, "uuid" | "bookUuid" | "type">,
): Promise<Job | null> {
  if (!job.bookUuid || job.type === "book_update_files") return null

  const isAlign = job.type === "book_align"
  const blockedTypes: JobType[] = isAlign ? ["book_transcode"] : ["book_align"]
  const blockedStatuses = isAlign ? ACTIVE_JOB_STATUSES : (["RUNNING"] as const)

  const row = await db
    .selectFrom("job")
    .selectAll()
    .where("bookUuid", "=", job.bookUuid)
    .where("uuid", "!=", job.uuid)
    .where("type", "in", blockedTypes)
    .where("status", "in", blockedStatuses)
    .limit(1)
    .executeTakeFirst()

  return row ?? null
}

export async function updateJob(uuid: UUID, patch: JobUpdate): Promise<Job> {
  const { stats, ...rest } = patch

  const row = await db
    .updateTable("job")
    .set({
      ...rest,
      ...(stats !== undefined && { stats: JSON.stringify(stats) }),
    })
    .where("uuid", "=", uuid)
    .returningAll()
    .executeTakeFirstOrThrow()

  const display = await getDisplayJob(row.uuid)
  if (display) {
    emit({ type: "jobUpdated", jobUuid: row.uuid, payload: display })
  }

  return row
}

export async function getNextJobPosition(): Promise<number> {
  const row = await db
    .selectFrom("job")
    .select("position")
    .where("status", "in", ACTIVE_JOB_STATUSES)
    .orderBy("position", "desc")
    .limit(1)
    .executeTakeFirst()
  return (row?.position ?? -1) + 1
}

export async function reorderActiveJobs(orderedUuids: UUID[]): Promise<void> {
  await db.transaction().execute(async (tr) => {
    for (const [index, uuid] of orderedUuids.entries()) {
      await tr
        .updateTable("job")
        .set({ position: index })
        .where("uuid", "=", uuid)
        .where("status", "in", ACTIVE_JOB_STATUSES)
        .execute()
    }
  })
  const reordered = await getDisplayJobs({ statuses: ACTIVE_JOB_STATUSES })
  for (const job of reordered) {
    if (!orderedUuids.includes(job.uuid)) continue
    emit({ type: "jobUpdated", jobUuid: job.uuid, payload: job })
  }
}

export async function getFinishedJobStats(
  limit = 100,
): Promise<{ config: RunConfig; restart: RestartMode; stats: JobStats }[]> {
  const rows = await db
    .selectFrom("job")
    .select(["config", "restart", "stats"])
    .where("status", "=", "DONE")
    .where("stats", "is not", null)
    .orderBy("finishedAt", "desc")
    .limit(limit)
    .execute()

  return rows
    .filter(
      (row): row is typeof row & { config: RunConfig; stats: JobStats } =>
        row.config !== null && row.stats !== null,
    )
    .map((row) => ({
      config: row.config,
      restart: row.restart ?? false,
      stats: row.stats,
    }))
}

export function nowTimestamp(): string {
  return new Date().toISOString().replace(/\.\d+/, "")
}
