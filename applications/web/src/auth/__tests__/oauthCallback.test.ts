import { NextRequest } from "next/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { GET } from "@/app/api/v2/auth/[...nextauth]/route"
import { startOAuthSignIn } from "@/auth/auth"

const browser = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  headers: {} as Record<string, string>,
}))

vi.mock("next/headers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/headers")>()),
  headers: () => Promise.resolve(new Headers(browser.headers)),
  cookies: () =>
    Promise.resolve({
      get: () => undefined,
      set: (name: string, value: string) => browser.cookies.set(name, value),
      delete: () => undefined,
    }),
}))

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: (url: string) => {
    throw new Error(url)
  },
}))

vi.mock("@/env", async (importOriginal) => {
  const { env } = await importOriginal<typeof import("@/env")>()
  return {
    env: {
      ...env,
      get AUTH_URL() {
        return process.env["AUTH_URL"]
      },
    },
  }
})

const issuer = "https://id.example.com"

let ctx!: TestDbContext
let exchangedRedirectUri: string | null

beforeEach(async () => {
  ctx = setupTestDb()
  exchangedRedirectUri = null
  browser.cookies.clear()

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
          issuer,
          allowRegistration: true,
        },
      ]),
    })
    .where("name", "=", "authProviders")
    .execute()

  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) =>
    answerAsProvider(new Request(input, init)),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  ctx[Symbol.dispose]()
})

async function answerAsProvider(request: Request) {
  const { pathname } = new URL(request.url)

  if (pathname === "/.well-known/openid-configuration") {
    return Response.json({
      issuer,
      authorization_endpoint: `${issuer}/authorize`,
      token_endpoint: `${issuer}/token`,
      userinfo_endpoint: `${issuer}/userinfo`,
    })
  }

  if (pathname === "/token") {
    const body = new URLSearchParams(await request.text())
    exchangedRedirectUri = body.get("redirect_uri")
    const now = Math.floor(Date.now() / 1000)
    const idToken = [
      { alg: "RS256" },
      { iss: issuer, aud: "client", sub: "reader", iat: now, exp: now + 60 },
      "signature",
    ]
      .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
      .join(".")

    return Response.json({
      access_token: "access",
      token_type: "bearer",
      id_token: idToken,
    })
  }

  return Response.json({
    sub: "reader",
    name: "Reader",
    email: "reader@example.com",
  })
}

async function setWebUrl(webUrl: string) {
  await ctx.db
    .updateTable("settings")
    .set({ value: JSON.stringify(webUrl) })
    .where("name", "=", "webUrl")
    .execute()
}

async function signIn(headers: Record<string, string>) {
  browser.headers = headers

  const redirected = (await startOAuthSignIn("pocket-id", "/shelves").catch(
    (error: unknown) => error,
  )) as Error
  const authorizeUrl = new URL(redirected.message)

  const query = new URLSearchParams({
    code: "code",
    state: authorizeUrl.searchParams.get("state") ?? "",
  })
  const cookie = Array.from(
    browser.cookies,
    ([name, value]) => `${name}=${value}`,
  ).join("; ")
  const callback = await GET(
    new NextRequest(
      `http://0.0.0.0:8001/api/v2/auth/callback/pocket-id?${query}`,
      { headers: { ...headers, cookie } },
    ),
  )
  const sessionCookie = callback.headers
    .getSetCookie()
    .find((header) => header.startsWith("st_token="))

  return {
    requestedRedirectUri: authorizeUrl.searchParams.get("redirect_uri"),
    exchangedRedirectUri,
    landsOn: new URL(callback.headers.get("Location") ?? "").origin,
    signedIn: !!sessionCookie,
    secure: !!sessionCookie?.includes("Secure"),
  }
}

function signedInAt(origin: string, secure: boolean) {
  const redirectUri = `${origin}/api/v2/auth/callback/pocket-id`
  return {
    requestedRedirectUri: redirectUri,
    exchangedRedirectUri: redirectUri,
    landsOn: origin,
    signedIn: true,
    secure,
  }
}

const throughProxy = {
  "x-forwarded-host": "books.example.com",
  "x-forwarded-proto": "https",
}

describe("OAuth address", () => {
  it("is the Web URL, not the address on the request", async () => {
    await setWebUrl("https://library.example.com/")

    expect(await signIn(throughProxy)).toEqual(
      signedInAt("https://library.example.com", true),
    )
  })

  it("is the Web URL when the proxy hides https", async () => {
    await setWebUrl("https://books.example.com")

    expect(
      await signIn({ ...throughProxy, "x-forwarded-proto": "http" }),
    ).toEqual(signedInAt("https://books.example.com", false))
  })

  it.each(["", "books.example.com", "books.local:8001"])(
    "is the address on the request when the Web URL is %j",
    async (webUrl) => {
      await setWebUrl(webUrl)

      expect(await signIn(throughProxy)).toEqual(
        signedInAt("https://books.example.com", true),
      )
    },
  )

  it("is AUTH_URL when that is set", async () => {
    await setWebUrl("https://library.example.com")
    vi.stubEnv("AUTH_URL", "https://public.example.com/api/v2/auth")

    expect(
      await signIn({ ...throughProxy, "x-forwarded-proto": "https,http" }),
    ).toEqual(signedInAt("https://public.example.com", true))
  })
})
