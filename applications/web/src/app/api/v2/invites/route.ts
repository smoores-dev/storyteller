import { randomBytes } from "node:crypto"

import { NextResponse } from "next/server"

import { type InviteRequest } from "@/apiModels"
import { withHasPermission } from "@/auth/auth"
import {
  DemoUserLimitError,
  IdentifierTakenError,
  createUser,
  getInvites,
} from "@/database/users"
import { sendInvite } from "@/invites"
import { logger } from "@/logging"

export const dynamic = "force-dynamic"

/**
 * @summary Create an invite for a new user
 * @desc If the server is configured for SMTP, this will also trigger
 *       an email send to the specified email address with a link to
 *       accept the invite.
 */
export const POST = withHasPermission("userCreate")(async (request) => {
  const { email, ...permissions } = (await request.json()) as InviteRequest

  const key = randomBytes(6).toString("hex")

  try {
    await createUser(email, key, permissions)
  } catch (e) {
    if (e instanceof IdentifierTakenError) {
      return NextResponse.json({ message: e.message }, { status: 409 })
    }

    if (e instanceof DemoUserLimitError) {
      return NextResponse.json(
        { code: "demo-user-limit", message: e.message },
        { status: 403 },
      )
    }

    throw e
  }

  try {
    await sendInvite(email, key)
  } catch (e) {
    logger.error("Failed to send invite")
    logger.error(e)
  }

  return NextResponse.json({ email, key })
})

/**
 * @summary List all invites
 * @desc '
 */
export const GET = withHasPermission("inviteList")(async () => {
  const invites = await getInvites()
  return NextResponse.json(invites)
})
