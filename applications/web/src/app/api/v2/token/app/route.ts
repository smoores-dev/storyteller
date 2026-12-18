import { addMinutes, isPast } from "date-fns"
import { type JwtPayload, sign, verify } from "jsonwebtoken"
import { type NextRequest } from "next/server"

import {
  createSessionTokenForUserId,
  nextAuth,
  readSecretKey,
} from "@/auth/auth"
import { getUser } from "@/database/users"
import { logger } from "@/logging"
import { type UUID } from "@/uuid"

const JWT_ALGORITHM = "HS256"

// 35 years — Leave mobile app logged in basically
// indefinitely
export const maxAge = 35 * 365 * 24 * 60 * 60

export async function createAccessToken(
  data: Record<string, string>,
  expires: Date,
) {
  const payload = {
    ...data,
    exp: expires.valueOf(),
  }

  return sign(payload, await readSecretKey(), { algorithm: JWT_ALGORITHM })
}

const callbackUrl = "storyteller://settings"

export const GET: ReturnType<typeof nextAuth.auth> = await (nextAuth.auth(
  async (request) => {
    if (request.auth) {
      const token = await createAccessToken(
        {
          sub: request.auth.user.username ?? request.auth.user.email,
          userId: request.auth.user.id,
        },
        addMinutes(new Date(), 5),
      )

      return new Response(null, {
        status: 302,
        headers: { Location: `${callbackUrl}?token=${token}` },
      })
    }

    return new Response(null, {
      status: 302,
      headers: {
        Location: `/login?callbackUrl=${encodeURIComponent("/api/v2/token/app")}`,
      },
    })
    // We have to do a cast here because NextAuthResult is
    // typed incorrectly: the `auth` function becmomes async
    // when passed a lazy init function
  },
) as unknown as Promise<ReturnType<typeof nextAuth.auth>>)

export async function POST(request: NextRequest) {
  const unauthorized = new Response(null, { status: 401 })

  const { token } = (await request.json()) as { token: string }

  const payload = verify(token, await readSecretKey(), {
    algorithms: [JWT_ALGORITHM],
    complete: false,
  }) as JwtPayload

  const expiration = payload.exp
  if (!expiration || isPast(expiration)) {
    logger.debug(`Short-lived token exired: ${expiration}`)
    return unauthorized
  }

  const userId = payload["userId"] as string | undefined
  if (!userId) {
    logger.debug(`Short-lived token missing user id`)
    return unauthorized
  }

  const user = await getUser(userId as UUID)
  if (!user) {
    logger.debug(`Failed to get user for id: ${userId}`)
    return unauthorized
  }

  try {
    const session = await createSessionTokenForUserId(user.id, maxAge)
    return Response.json(session)
  } catch (e) {
    logger.error({ msg: "Failed to create session for user", err: e })
    return unauthorized
  }
}
