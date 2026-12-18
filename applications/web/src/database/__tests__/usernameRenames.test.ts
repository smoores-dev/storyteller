import { randomUUID } from "node:crypto"

import { describe, expect, it } from "vitest"

import { type TestDbContext, setupTestDb } from "@/__tests__/harness/testDb"
import { dismissalKey } from "@/announcement-builtins"
import { getPendingAnnouncements } from "@/database/announcements"
import { setUserSetting } from "@/database/userSettings"
import {
  getPendingUsernameRename,
  getUsernameRenames,
  renamedSuffix,
} from "@/database/usernameRenames"
import { getUser } from "@/database/users"
import { type UUID } from "@/uuid"

async function pendingKeys(id: UUID) {
  const user = await getUser(id)
  if (!user) {
    throw new Error("user not found")
  }

  return (await getPendingAnnouncements(user)).map((a) => a.key)
}

async function insertUser(
  ctx: TestDbContext,
  username: string,
  settingsUpdate = false,
) {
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
      username,
      email: `${id}@example.com`,
      userPermissionUuid: uuid,
    })
    .execute()
  return id
}

describe("username renames", () => {
  it("finds users whose username carries their own renamed suffix", async () => {
    using ctx = setupTestDb()
    const renamed = await insertUser(ctx, "placeholder")
    await ctx.db
      .updateTable("user")
      .set({ username: `alice${renamedSuffix(renamed)}` })
      .where("id", "=", renamed)
      .execute()
    await insertUser(ctx, "bob-renamed-00000000")

    expect(await getUsernameRenames()).toEqual([
      expect.objectContaining({
        userId: renamed,
        oldUsername: "alice",
        newUsername: `alice${renamedSuffix(renamed)}`,
      }),
    ])
    expect(await getPendingUsernameRename(renamed)).not.toBeNull()
  })

  it("stops telling the user once they pick a new username", async () => {
    using ctx = setupTestDb()
    const renamed = await insertUser(ctx, "placeholder")
    await ctx.db
      .updateTable("user")
      .set({ username: "alice-new" })
      .where("id", "=", renamed)
      .execute()

    expect(await getPendingUsernameRename(renamed)).toBeNull()
  })

  it("shows admins the list and the renamed user their own notice", async () => {
    using ctx = setupTestDb()
    const admin = await insertUser(ctx, "admin", true)
    const renamed = await insertUser(ctx, "placeholder")
    await ctx.db
      .updateTable("user")
      .set({ username: `alice${renamedSuffix(renamed)}` })
      .where("id", "=", renamed)
      .execute()

    const adminKeys = await pendingKeys(admin)
    expect(adminKeys).toContain("usernames-renamed")
    expect(adminKeys).toContain("whisper-aligner-removed")
    expect(adminKeys).not.toContain("username-renamed")

    const userKeys = await pendingKeys(renamed)
    expect(userKeys).toContain("username-renamed")
    expect(userKeys).not.toContain("usernames-renamed")
    expect(userKeys).not.toContain("whisper-aligner-removed")

    await setUserSetting(renamed, dismissalKey("username-renamed"), true)
    expect(await pendingKeys(renamed)).not.toContain("username-renamed")
  })
})
