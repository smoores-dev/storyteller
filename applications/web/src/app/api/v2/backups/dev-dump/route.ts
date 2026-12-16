import { createReadStream } from "node:fs"
import { rm } from "node:fs/promises"
import { Readable } from "node:stream"

import contentDisposition from "content-disposition"
import { NextResponse } from "next/server"
import { z } from "zod"

import { withHasPermission } from "@/auth/auth"
import { createDevDump } from "@/devDump"

export const dynamic = "force-dynamic"

const BodySchema = z.object({
  bookCount: z.number().int().min(1),
})

export const POST = withHasPermission("settingsUpdate")(async (request) => {
  const json = (await request.json().catch(() => null)) as unknown
  const parsed = BodySchema.safeParse(json)

  if (!parsed.success) {
    return NextResponse.json(
      { message: "Invalid request body", issues: parsed.error.issues },
      { status: 400 },
    )
  }

  let dump
  try {
    dump = await createDevDump(parsed.data.bookCount)
  } catch (err) {
    return NextResponse.json(
      {
        error: `Failed to create development dump: ${err instanceof Error ? err.message : String(err)}`,
      },
      { status: 500 },
    )
  }

  const readStream = createReadStream(dump.path)
  readStream.once("close", () => {
    void rm(dump.path, { force: true })
  })

  return new Response(Readable.toWeb(readStream) as ReadableStream, {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Length": String(dump.size),
      "Content-Disposition": contentDisposition(dump.filename, {
        type: "attachment",
      }),
    },
  })
})
