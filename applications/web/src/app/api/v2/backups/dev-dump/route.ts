import { NextResponse } from "next/server"
import { z } from "zod"

import { zipResponse } from "@/assets/zip"
import { withHasPermission } from "@/auth/auth"
import { createDevDump } from "@/devDump"

export const dynamic = "force-dynamic"

const BodySchema = z.object({
  bookCount: z.number().int().min(1),
})

export const POST = withHasPermission("settingsUpdate")(async (request) => {
  const form = await request.formData()
  const parsed = BodySchema.safeParse(JSON.parse(form.get("json") as string))

  if (!parsed.success) {
    return NextResponse.json(
      { message: "Invalid request body", issues: parsed.error.issues },
      { status: 400 },
    )
  }

  const { filename, ...zip } = await createDevDump(parsed.data.bookCount)

  return zipResponse(zip, filename)
})
