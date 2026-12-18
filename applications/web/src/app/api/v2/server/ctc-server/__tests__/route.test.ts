import { randomUUID } from "node:crypto"
import { type Server, createServer } from "node:http"
import { type AddressInfo } from "node:net"

import { NextRequest } from "next/server"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest"

import { type TestDbContext, setupTestDb } from "@/__tests__/harness/testDb"
import { POST } from "@/app/api/v2/server/ctc-server/route"

let ctx!: TestDbContext
let server!: Server
let origin!: string

const REMOTE_BODY = "internal-only page content"

async function sessionWith(permissions: {
  bookProcess: boolean
  settingsUpdate: boolean
}) {
  const permission = await ctx.db
    .insertInto("userPermission")
    .values(permissions)
    .returning("uuid as uuid")
    .executeTakeFirstOrThrow()

  const user = await ctx.db
    .insertInto("user")
    .values({
      username: "admin",
      name: "admin",
      email: "admin@example.com",
      userPermissionUuid: permission.uuid,
    })
    .returning("id as id")
    .executeTakeFirstOrThrow()

  const sessionToken = randomUUID()
  await ctx.db
    .insertInto("session")
    .values({
      userId: user.id,
      sessionToken,
      expires: new Date(Date.now() + 60_000),
    })
    .execute()

  return sessionToken
}

async function testServer(token: string, url: string) {
  const response = await POST(
    new NextRequest("http://localhost/api/v2/server/ctc-server", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ url, apiKey: "key" }),
    }),
    { params: Promise.resolve({}) },
  )
  return { status: response?.status, body: await response?.text() }
}

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url?.startsWith("/unauthorized/")) {
      response.writeHead(401).end(REMOTE_BODY)
      return
    }

    if (request.url?.startsWith("/broken/")) {
      response.writeHead(500).end(REMOTE_BODY)
      return
    }

    response.writeHead(200, { "Content-Type": "text/html" }).end(REMOTE_BODY)
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
})

beforeEach(() => {
  ctx = setupTestDb()
})

afterEach(() => {
  ctx[Symbol.dispose]()
})

describe("POST /api/v2/server/ctc-server", () => {
  it("is forbidden without settingsUpdate", async () => {
    const token = await sessionWith({
      bookProcess: true,
      settingsUpdate: false,
    })

    const { status } = await testServer(token, origin)

    expect(status).toBe(403)
  })

  it("only accepts http and https URLs", async () => {
    const token = await sessionWith({ bookProcess: true, settingsUpdate: true })

    for (const url of ["file:///etc/passwd", "data:,{}", "not a url"]) {
      const { status } = await testServer(token, url)
      expect(status).toBe(400)
    }
  })

  it("reports the status without echoing what the server sent", async () => {
    const token = await sessionWith({ bookProcess: true, settingsUpdate: true })

    const broken = await testServer(token, `${origin}/broken`)
    const unauthorized = await testServer(token, `${origin}/unauthorized`)
    const notGhostStory = await testServer(token, origin)

    expect(broken).toEqual({
      status: 502,
      body: JSON.stringify({ error: "The server answered with status 500" }),
    })
    expect(unauthorized).toEqual({
      status: 502,
      body: JSON.stringify({ error: "The server rejected the API key" }),
    })
    expect(notGhostStory).toEqual({
      status: 502,
      body: JSON.stringify({
        error: "The server does not run a compatible version of ghost-story",
      }),
    })
  })

  it("says so when nothing answers", async () => {
    const token = await sessionWith({ bookProcess: true, settingsUpdate: true })
    const closed = createServer()
    await new Promise<void>((resolve) => closed.listen(0, "127.0.0.1", resolve))
    const { port } = closed.address() as AddressInfo
    await new Promise((resolve) => closed.close(resolve))

    const unreachable = await testServer(token, `http://127.0.0.1:${port}`)

    expect(unreachable).toEqual({
      status: 502,
      body: JSON.stringify({ error: "Could not reach the server" }),
    })
  })
})
