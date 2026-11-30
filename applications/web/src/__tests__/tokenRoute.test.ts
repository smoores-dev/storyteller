import assert from "node:assert"

import { NextRequest } from "next/server"
import { describe, it } from "vitest"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { POST as legacyTokenPOST } from "@/app/api/token/route"
import { POST as tokenPOST } from "@/app/api/v2/token/route"
import { createSessionTokenForUserId, hashPassword } from "@/auth/auth"
import { createAdminUser, getUserByUsernameOrEmail } from "@/database/users"

async function createVictim() {
  await createAdminUser(
    "victim",
    "Victim",
    "victim@example.com",
    await hashPassword("correct horse"),
  )
  const user = await getUserByUsernameOrEmail("victim")
  assert.ok(user)
  return createSessionTokenForUserId(user.id)
}

function tokenRequest(path: string, fields: Record<string, string>) {
  const body = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    body.set(key, value)
  }

  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    body,
    headers: { "X-Auth-Return-Redirect": "1" },
  })
}

describe("token routes", () => {
  it("rejects a wrong password even with X-Auth-Return-Redirect", async () => {
    using _db = setupTestDb()
    await createVictim()

    const response = await tokenPOST(
      tokenRequest("/api/v2/token", {
        usernameOrEmail: "victim",
        password: "wrong",
      }),
    )

    assert.strictEqual(response.status, 401)
  })

  it("rejects a wrong password on the legacy route", async () => {
    using _db = setupTestDb()
    await createVictim()

    const response = await legacyTokenPOST(
      tokenRequest("/api/token", { username: "victim", password: "wrong" }),
    )

    assert.strictEqual(response.status, 401)
  })

  it("issues a new session instead of returning an existing one", async () => {
    using _db = setupTestDb()
    const existing = await createVictim()

    const response = await tokenPOST(
      tokenRequest("/api/v2/token", {
        usernameOrEmail: "victim",
        password: "correct horse",
      }),
    )

    assert.strictEqual(response.status, 200)
    const token = (await response.json()) as { access_token: string }
    assert.notStrictEqual(token.access_token, existing.access_token)

    const sessions = await _db.db
      .selectFrom("session")
      .select("sessionToken")
      .execute()
    assert.ok(sessions.some((s) => s.sessionToken === token.access_token))
  })
})
