import assert from "node:assert"

import { addMinutes } from "date-fns"
import { NextRequest } from "next/server"
import { describe, it } from "vitest"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { GET, POST, createAccessToken } from "@/app/api/v2/token/app/route"
import { createSessionTokenForUserId, hashPassword } from "@/auth/auth"
import {
  acceptInvite,
  createAdminUser,
  createCredentialsAccount,
  createUser,
  getUserByUsernameOrEmail,
  updateUser,
} from "@/database/users"

const READER_PERMISSIONS = {
  bookRead: true,
  bookDownload: true,
  bookList: true,
  bookCreate: false,
  bookDelete: false,
  bookProcess: false,
  bookUpdate: false,
  collectionCreate: false,
  inviteList: false,
  inviteDelete: false,
  userCreate: false,
  userList: false,
  userRead: false,
  userDelete: false,
  userUpdate: false,
  userPasswordReset: false,
  settingsUpdate: false,
}

async function createUsers() {
  await createAdminUser(
    "admin",
    "Admin",
    "admin@example.com",
    await hashPassword("admin password"),
  )
  await createUser("mallory@example.com", "mallory-invite", READER_PERMISSIONS)
  await acceptInvite("mallory@example.com", "mallory-invite")
  await createCredentialsAccount(
    "mallory",
    "Mallory",
    "mallory@example.com",
    await hashPassword("mallory password"),
  )

  const admin = await getUserByUsernameOrEmail("admin")
  const mallory = await getUserByUsernameOrEmail("mallory")
  assert.ok(admin)
  assert.ok(mallory)

  return { admin, mallory }
}

async function exchange(token: string) {
  return POST(
    new NextRequest("http://localhost/api/v2/token/app", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),
  )
}

async function sessionOwner(
  db: ReturnType<typeof setupTestDb>["db"],
  response: Response,
) {
  const { access_token } = (await response.json()) as { access_token: string }
  const session = await db
    .selectFrom("session")
    .select("userId")
    .where("sessionToken", "=", access_token)
    .executeTakeFirstOrThrow()

  return session.userId
}

describe("app token route", () => {
  it("never hands out another user's session after a rename", async () => {
    using testDb = setupTestDb()
    const { admin, mallory } = await createUsers()

    await updateUser(mallory.id, { username: "admin@example.com" }).catch(
      () => undefined,
    )

    const { access_token } = await createSessionTokenForUserId(mallory.id)
    const handler = GET as unknown as (
      request: NextRequest,
      context: { params: Promise<object> },
    ) => Promise<Response>
    const redirect = await handler(
      new NextRequest("http://localhost/api/v2/token/app", {
        headers: { cookie: `st_token=${access_token}`, host: "localhost" },
      }),
      { params: Promise.resolve({}) },
    )
    const location = redirect.headers.get("Location")
    assert.ok(location)
    assert.ok(location.startsWith("storyteller://settings?token="))
    const token = new URL(location).searchParams.get("token")
    assert.ok(token)

    const response = await exchange(token)
    assert.strictEqual(response.status, 200)

    const owner = await sessionOwner(testDb.db, response)
    assert.notStrictEqual(owner, admin.id)
    assert.strictEqual(owner, mallory.id)
  })

  it("does not resolve a token subject as a username or email", async () => {
    using _db = setupTestDb()
    await createUsers()

    for (const sub of ["admin", "admin@example.com"]) {
      const token = await createAccessToken({ sub }, addMinutes(new Date(), 5))
      const response = await exchange(token)
      assert.strictEqual(response.status, 401)
    }
  })
})
