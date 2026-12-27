import { randomUUID } from "node:crypto"
import { readFile, readdir } from "node:fs/promises"
import { join } from "node:path"
import { cwd } from "node:process"

import { type AdapterUser } from "@auth/core/adapters"
import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { POST as createInvite } from "@/app/api/v2/invites/route"
import { GET as searchMetadata } from "@/app/api/v2/metadata/route"
import {
  GET as getProfile,
  PUT as updateProfile,
} from "@/app/api/v2/user/route"
import { POST as acceptInviteRoute } from "@/app/api/v2/users/route"
import { GET as getProgress } from "@/app/api/v3/books/[bookId]/progress/route"
import { createConfig, createSessionTokenForUserId } from "@/auth/auth"
import {
  READING_SCOPE,
  createApiToken,
  getApiTokenUser,
} from "@/database/apiTokens"
import { createUser, getInvites } from "@/database/users"
import { DEMO_READ_ONLY_CODE } from "@/demoReadOnlyCode"
import { documentedServerEnvVars } from "@/envSchema"
import { type UUID } from "@/uuid"

vi.hoisted(() => {
  process.env["STORYTELLER_DEMO_MODE"] = "true"
})

vi.mock("@/invites", () => ({ sendInvite: () => Promise.resolve() }))

const SRC = join(cwd(), "src")

const DEMO_ALLOWED_HANDLERS = [
  "POST app/api/token/route.ts",
  "POST app/api/v2/auth/[...nextauth]/route.ts",
  "POST app/api/v2/books/files/route.ts",
  "POST app/api/v2/device/start/route.ts",
  "POST app/api/v2/device/token/route.ts",
  "POST app/api/v2/logout/route.ts",
  "POST app/api/v2/shelves/preview/route.ts",
  "POST app/api/v2/token/app/route.ts",
  "POST app/api/v2/token/route.ts",
  "POST app/api/v2/users/route.ts",
  "POST app/opds/auth/token/route.ts",
]

const REVIEWED_SERVER_ACTIONS = [
  "actions/getReferencePathsAction.ts",
  "actions/getSuggestedImportPathAction.ts",
  "actions/listDirectoryAction.ts",
  "app/(v3)/v3/_/actions/changeLocaleAction.ts",
  "app/(v3)/v3/device/page.tsx",
  "app/(v3)/v3/forgot-password/page.tsx",
  "app/(v3)/v3/init/page.tsx",
  "app/(v3)/v3/invites/[inviteKey]/page.tsx",
  "app/(v3)/v3/login/page.tsx",
  "app/(v3)/v3/reset-password/[token]/page.tsx",
]

const ALL_BUT_USER_CREATE = {
  bookCreate: true,
  bookDelete: true,
  bookRead: true,
  bookProcess: true,
  bookDownload: true,
  bookUpdate: true,
  bookList: true,
  collectionCreate: true,
  inviteList: true,
  inviteDelete: true,
  userCreate: false,
  userList: true,
  userRead: true,
  userDelete: true,
  userUpdate: true,
  userPasswordReset: true,
  settingsUpdate: true,
}

type Handler = (
  request: NextRequest,
  context: { params: Promise<Record<string, unknown>> },
) => Promise<Response>

let ctx!: TestDbContext

beforeEach(() => {
  ctx = setupTestDb()
})

afterEach(() => {
  ctx[Symbol.dispose]()
})

async function insertUser(username: string, permissions: object) {
  const { uuid } = await ctx.db
    .insertInto("userPermission")
    .values(permissions)
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()

  const { id } = await ctx.db
    .insertInto("user")
    .values({
      username,
      name: username,
      email: `${username}@example.com`,
      userPermissionUuid: uuid,
    })
    .returning("id as id")
    .executeTakeFirstOrThrow()

  return id
}

const insertDemoUser = () => insertUser("demo", ALL_BUT_USER_CREATE)

const insertAdmin = () =>
  insertUser("admin", { ...ALL_BUT_USER_CREATE, userCreate: true })

async function sessionFor(userId: UUID) {
  return (await createSessionTokenForUserId(userId)).access_token
}

async function call(
  handler: unknown,
  method: string,
  token: string | null,
  body?: unknown,
) {
  return (handler as Handler)(
    new NextRequest("http://localhost/api/test?format=ebook", {
      method,
      headers: {
        host: "localhost",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ bookId: randomUUID() }) },
  )
}

async function sourceFiles() {
  const entries = await readdir(SRC, { recursive: true })
  return entries.map((entry) => entry.replaceAll("\\", "/")).sort()
}

async function mutatingHandlers() {
  const routes = (await sourceFiles()).filter((file) =>
    /^app\/.*\/route\.tsx?$/.test(file),
  )

  const handlers: { name: string; method: string; handler: unknown }[] = []
  for (const route of routes) {
    const exports = (await import(join(SRC, route))) as Record<string, unknown>
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      if (!exports[method]) continue
      handlers.push({
        name: `${method} ${route}`,
        method,
        handler: exports[method],
      })
    }
  }

  return handlers
}

describe("demo mode coverage", () => {
  it("blocks every mutating route that isn't explicitly allowed", async () => {
    const token = await sessionFor(await insertDemoUser())
    const handlers = await mutatingHandlers()
    expect(handlers.length).toBeGreaterThan(100)

    const open: string[] = []
    for (const { name, method, handler } of handlers) {
      if (DEMO_ALLOWED_HANDLERS.includes(name)) continue

      const response = await call(handler, method, token, {}).catch(() => null)
      const body = (await response?.json().catch(() => null)) as {
        code?: string
      } | null
      if (response?.status !== 403 || body?.code !== DEMO_READ_ONLY_CODE) {
        open.push(name)
      }
    }

    expect(open).toEqual([])
  })

  it("only allows routes that exist", async () => {
    const names = (await mutatingHandlers()).map(({ name }) => name)
    expect(names).toEqual(expect.arrayContaining(DEMO_ALLOWED_HANDLERS))
  })

  it("has a reviewed list of files with server actions", async () => {
    const withActions: string[] = []
    for (const file of await sourceFiles()) {
      if (!/\.tsx?$/.test(file) || file.includes("__tests__")) continue
      const source = await readFile(join(SRC, file), "utf-8")
      if (/^\s*["']use server["']/m.test(source)) withActions.push(file)
    }

    expect(withActions).toEqual(REVIEWED_SERVER_ACTIONS)
  })
})

describe("demo mode users", () => {
  it("marks the demo user as read-only and lets the admin make changes", async () => {
    const demo = await sessionFor(await insertDemoUser())
    const admin = await sessionFor(await insertAdmin())

    expect(await (await call(getProfile, "GET", demo)).json()).toMatchObject({
      readOnly: true,
    })
    expect(await (await call(getProfile, "GET", admin)).json()).toMatchObject({
      readOnly: false,
    })
    const response = await call(updateProfile, "PUT", admin, { name: "New" })
    expect(response.status).toBe(200)
  })

  it("does not treat an admin's scoped API token as the demo user", async () => {
    const adminToken = await createApiToken(
      await insertAdmin(),
      "OPDS",
      READING_SCOPE,
    )
    const demoToken = await createApiToken(
      await insertDemoUser(),
      "OPDS",
      READING_SCOPE,
    )

    expect((await getApiTokenUser(adminToken))?.demoReadOnly).toBe(false)
    expect((await getApiTokenUser(demoToken))?.demoReadOnly).toBe(true)
  })

  it("blocks metadata searches but allows reading progress", async () => {
    const token = await sessionFor(await insertDemoUser())

    expect((await call(searchMetadata, "GET", token)).status).toBe(403)
    expect((await call(getProgress, "GET", token)).status).toBe(404)
  })
})

describe("demo mode user limit", () => {
  const invite = { email: "new@example.com", bookRead: true }

  it("allows inviting and accepting a second user but not a third", async () => {
    const admin = await sessionFor(await insertAdmin())

    expect((await call(createInvite, "POST", admin, invite)).status).toBe(200)

    const refused = await call(createInvite, "POST", admin, {
      ...invite,
      email: "third@example.com",
    })
    expect(refused.status).toBe(403)
    expect(await refused.json()).toMatchObject({ code: "demo-user-limit" })

    const [pending] = await getInvites()
    const accepted = await call(acceptInviteRoute, "POST", null, {
      email: pending?.email,
      inviteKey: pending?.inviteKey,
      username: "new",
      name: "New",
      password: "password",
    })
    expect(accepted.status).toBe(200)
  })

  it("refuses an older pending invite when there are already two other users", async () => {
    await createUser("new@example.com", "key", ALL_BUT_USER_CREATE)
    await insertAdmin()
    await insertDemoUser()

    const response = await call(acceptInviteRoute, "POST", null, {
      email: "new@example.com",
      inviteKey: "key",
      username: "new",
      name: "New",
      password: "password",
    })
    expect(response.status).toBe(401)
  })
})

describe("demo mode OAuth", () => {
  async function signIn(cookie?: string) {
    const config = await createConfig(
      new NextRequest(
        "http://localhost/api/v2/auth/signin",
        cookie ? { headers: { cookie } } : {},
      ),
    )

    return config.callbacks?.signIn?.({
      user: {
        id: randomUUID(),
        email: "visitor@example.com",
        emailVerified: null,
      } as AdapterUser,
      account: {
        provider: "pocket-id",
        type: "oidc",
        providerAccountId: "visitor",
      },
      profile: {},
    })
  }

  beforeEach(async () => {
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

  it("lets the admin link an account but not the demo user", async () => {
    const demo = await sessionFor(await insertDemoUser())
    const admin = await sessionFor(await insertAdmin())

    expect(await signIn(`st_token=${demo}`)).toBe(false)
    expect(await signIn(`st_token=${admin}`)).toBe(true)
  })

  it("refuses to register a third user", async () => {
    await insertAdmin()
    expect(await signIn()).toBe(true)

    await insertDemoUser()
    expect(await signIn()).toBe(false)
  })
})

describe("STORYTELLER_DEMO_MODE", () => {
  it("is off when set to false or left out", () => {
    const schema = documentedServerEnvVars.STORYTELLER_DEMO_MODE
    expect(schema.parse("false")).toBe(false)
    expect(schema.parse(undefined)).toBe(false)
    expect(schema.parse("true")).toBe(true)
  })
})
