import { randomUUID } from "node:crypto"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { type TestDbContext, setupTestDb } from "@/__tests__/harness/testDb"
import { dismissalKey } from "@/announcement-builtins"
import { getPendingAnnouncements } from "@/database/announcements"
import { setUserSetting } from "@/database/userSettings"
import { getUser } from "@/database/users"
import { getCurrentVersion } from "@/versions"

vi.mock("@/versions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/versions")>()),
  getCurrentVersion: vi.fn(),
}))

async function insertUser(ctx: TestDbContext, settingsUpdate: boolean) {
  const { uuid } = await ctx.db
    .insertInto("userPermission")
    .values({ settingsUpdate })
    .returning("uuid")
    .executeTakeFirstOrThrow()
  const id = randomUUID()
  await ctx.db
    .insertInto("user")
    .values({
      id,
      username: id,
      email: `${id}@example.com`,
      userPermissionUuid: uuid,
    })
    .execute()

  const user = await getUser(id)
  if (!user) {
    throw new Error("user not found")
  }

  return user
}

async function pendingKeys(user: Awaited<ReturnType<typeof insertUser>>) {
  return (await getPendingAnnouncements(user)).map((a) => a.key)
}

describe("announcements", () => {
  beforeEach(() => {
    vi.mocked(getCurrentVersion).mockReturnValue("3.0.0-beta.73")
  })

  it("tells admins on a beta that v3 is out before anything else", async () => {
    using ctx = setupTestDb()
    const admin = await insertUser(ctx, true)

    expect(await pendingKeys(admin)).toEqual([
      "v3-released",
      "whisper-aligner-removed",
    ])
  })

  it("leaves out what only an admin can act on for everyone else", async () => {
    using ctx = setupTestDb()
    const reader = await insertUser(ctx, false)

    expect(await pendingKeys(reader)).toEqual([])
  })

  it.each(["3.0.0", "3.0.0-nightly.3", "2.14.28"])(
    "shows no beta notices on %s",
    async (version) => {
      vi.mocked(getCurrentVersion).mockReturnValue(version)
      using ctx = setupTestDb()
      const admin = await insertUser(ctx, true)

      expect(await pendingKeys(admin)).toEqual([])
    },
  )

  it("does not come back once dismissed", async () => {
    using ctx = setupTestDb()
    const admin = await insertUser(ctx, true)
    await setUserSetting(admin.id, dismissalKey("v3-released"), true)

    expect(await pendingKeys(admin)).not.toContain("v3-released")
  })
})
