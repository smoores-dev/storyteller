import { randomUUID } from "node:crypto"

import { type AdapterUser } from "@auth/core/adapters"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { createConfig } from "@/auth/auth"
import { KyselyAdapter } from "@/database/authAdapter"
import { getInvite } from "@/database/users"

const jar = vi.hoisted(() => new Map<string, string>())

vi.mock("next/headers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/headers")>()),
  cookies: () =>
    Promise.resolve({
      get: (name: string) => {
        const value = jar.get(name)
        return value === undefined ? undefined : { name, value }
      },
      delete: (name: string) => jar.delete(name),
    }),
}))

let ctx!: TestDbContext

beforeEach(async () => {
  ctx = setupTestDb()
  jar.clear()

  await ctx.db
    .updateTable("settings")
    .set({
      value: JSON.stringify([
        {
          kind: "custom",
          name: "Pocket ID",
          type: "oidc",
          clientId: "client",
          clientSecret: "secret",
          issuer: "https://id.example.com",
          allowRegistration: true,
        },
      ]),
    })
    .where("name", "=", "authProviders")
    .execute()
})

afterEach(() => {
  ctx[Symbol.dispose]()
})

async function insertUser(
  email: string,
  extra: { username?: string; inviteKey?: string } = {},
) {
  const permission = await ctx.db
    .insertInto("userPermission")
    .values({ bookRead: true })
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()

  const user = await ctx.db
    .insertInto("user")
    .values({ email, userPermissionUuid: permission.uuid, ...extra })
    .returning("id as id")
    .executeTakeFirstOrThrow()

  return user.id
}

async function insertSession(email: string, expires: Date) {
  const userId = await insertUser(email)
  const sessionToken = randomUUID()
  await ctx.db
    .insertInto("session")
    .values({ userId, sessionToken, expires })
    .execute()

  return sessionToken
}

function profileUser(fields: {
  email: string
  providerId: string
  username?: string
}) {
  return {
    id: randomUUID(),
    emailVerified: null,
    ...fields,
  } as unknown as AdapterUser
}

async function signIn(options: {
  provider: string
  email: string
  providerAccountId?: string
  cookie?: string
}) {
  const config = await createConfig(
    new NextRequest(
      `http://localhost/api/v2/auth/callback/${options.provider}`,
      options.cookie ? { headers: { cookie: options.cookie } } : {},
    ),
  )

  return config.callbacks?.signIn?.({
    user: profileUser({
      email: options.email,
      providerId: options.provider,
    }),
    account: {
      provider: options.provider,
      type: "oidc",
      providerAccountId: options.providerAccountId ?? randomUUID(),
    },
    profile: {},
  })
}

describe("OAuth sign-in", () => {
  it("refuses a new account from a provider without registration", async () => {
    await insertUser("admin@example.com", { username: "admin" })

    expect(
      await signIn({ provider: "github", email: "stranger@example.com" }),
    ).toBe(false)
  })

  it("allows a new account from a provider with registration", async () => {
    expect(
      await signIn({ provider: "pocket-id", email: "stranger@example.com" }),
    ).toBe(true)
  })

  it("lets an already linked account sign in", async () => {
    const userId = await insertUser("member@example.com")
    await ctx.db
      .insertInto("account")
      .values({
        userId,
        type: "oidc",
        provider: "github",
        providerAccountId: "github-member",
      })
      .execute()

    expect(
      await signIn({
        provider: "github",
        email: "changed@example.com",
        providerAccountId: "github-member",
      }),
    ).toBe(true)
  })

  it("lets a signed-in user link a new provider", async () => {
    const sessionToken = await insertSession(
      "member@example.com",
      new Date(Date.now() + 60_000),
    )

    expect(
      await signIn({
        provider: "github",
        email: "elsewhere@example.com",
        cookie: `st_token=${sessionToken}`,
      }),
    ).toBe(true)
  })

  it("does not count an expired session as signed in", async () => {
    const sessionToken = await insertSession(
      "member@example.com",
      new Date(Date.now() - 60_000),
    )

    expect(
      await signIn({
        provider: "github",
        email: "elsewhere@example.com",
        cookie: `st_token=${sessionToken}`,
      }),
    ).toBe(false)
  })

  it("refuses an invite sign-in with another email and keeps the invite open", async () => {
    await insertUser("admin@example.com", { username: "admin" })
    await insertUser("invitee@example.com", { inviteKey: "invite-key" })
    jar.set("st_invite", "invite-key")

    expect(
      await signIn({ provider: "github", email: "admin@example.com" }),
    ).toBe(false)
    expect(await getInvite("invite-key")).toBeDefined()
  })

  it("accepts the invite after a sign-in with the invited email", async () => {
    await insertUser("invitee@example.com", { inviteKey: "invite-key" })
    jar.set("st_invite", "invite-key")

    expect(
      await signIn({ provider: "github", email: "invitee@example.com" }),
    ).toBe(true)
    expect(await getInvite("invite-key")).toBeUndefined()
    expect(jar.has("st_invite")).toBe(false)
  })
})

describe("auth adapter", () => {
  it("only creates users for providers that allow registration", async () => {
    const adapter = KyselyAdapter(ctx.db, undefined, new Set(["pocket-id"]))

    await expect(
      adapter.createUser?.(
        profileUser({ email: "github@example.com", providerId: "github" }),
      ),
    ).rejects.toThrow()

    const created = await adapter.createUser?.(
      profileUser({ email: "pocket@example.com", providerId: "pocket-id" }),
    )
    expect(created?.email).toBe("pocket@example.com")
  })

  it("drops a username that is already taken", async () => {
    await insertUser("admin@example.com", { username: "admin" })
    const adapter = KyselyAdapter(ctx.db, undefined, new Set(["pocket-id"]))

    const created = await adapter.createUser?.(
      profileUser({
        email: "newcomer@example.com",
        providerId: "pocket-id",
        username: "Admin",
      }),
    )

    expect(created).toMatchObject({
      email: "newcomer@example.com",
      username: null,
    })
  })

  it("finds users by email only", async () => {
    await insertUser("owner@example.com", { username: "shared@example.com" })
    const adapter = KyselyAdapter(ctx.db)

    expect(await adapter.getUserByEmail?.("shared@example.com")).toBeNull()
    expect(await adapter.getUserByEmail?.("owner@example.com")).toMatchObject({
      email: "owner@example.com",
    })
  })
})
