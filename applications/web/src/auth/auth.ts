import { randomUUID } from "node:crypto"

import { hash, verify as verifyPassword } from "argon2"
import { type Insertable } from "kysely"
import NextAuth, {
  CredentialsSignin,
  type DefaultSession,
  type NextAuthConfig,
  type Session,
} from "next-auth"
import type {
  OAuth2Config,
  OAuthUserConfig,
  OIDCConfig,
} from "next-auth/providers"
import Credentials from "next-auth/providers/credentials"
import type { ReadonlyHeaders } from "next/dist/server/web/spec-extension/adapters/headers"
import { cookies, headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { type NextRequest, NextResponse } from "next/server"

import { getCookieDomain } from "@/cookies"
import {
  READING_SCOPE,
  getApiTokenUser,
  isApiToken,
  scopePermissions,
} from "@/database/apiTokens"
import { KyselyAdapter } from "@/database/authAdapter"
import { db } from "@/database/connection"
import { type DB } from "@/database/schema"
import { getSettings } from "@/database/settings"
import { type CustomAuthProvider } from "@/database/settingsTypes"
import {
  type Permission,
  type UserPermissionSet,
  type UserWithPermissions,
  acceptInvite,
  getInvite,
  getUserByUsernameOrEmail,
  isDemoUserLimitExceeded,
  isDemoUserLimitReached,
  updateUserByEmail,
} from "@/database/users"
import { demoReadOnlyResponse, isDemoReadOnly } from "@/demoMode"
import { getPublicUrl } from "@/deviceAuthorization"
import { env } from "@/env"
import { requestOrigin } from "@/requestOrigin"
import { readSecretKey } from "@/secretKey"
import type { UUID } from "@/uuid"

import { Providers } from "./providers"

declare module "next-auth" {
  interface Session {
    user: Awaited<ReturnType<typeof getUserByUsernameOrEmail>> &
      DefaultSession["user"]
  }

  interface User {
    username: string | null
    permissions: UserPermissionSet | null
    userPermissionUuid: UUID
  }
}

export { readSecretKey }

export function fromDate(time: number, date = Date.now()) {
  return new Date(date + time * 1000)
}

const adapter = KyselyAdapter(db)

// 30 days
export const maxAge = 30 * 24 * 60 * 60

const credentialsProvider = Credentials({
  credentials: {
    usernameOrEmail: {
      type: "text",
      label: "Username or email",
    },
    password: {
      type: "password",
      label: "Password",
      placeholder: "********",
    },
  },
  async authorize(credentials) {
    return authenticateUser(
      credentials.usernameOrEmail as string,
      credentials.password as string,
    )
  },
})

export function customProviderId(name: string) {
  return name
    .toLowerCase()
    .replaceAll(/ +/g, "-")
    .replaceAll(/[^a-zA-Z0-9-]/g, "")
}

export async function getOAuthOrigin(requestHeaders: Pick<Headers, "get">) {
  const url =
    env.AUTH_URL ?? (await getPublicUrl(requestOrigin(requestHeaders)))

  return new URL(url).origin
}

export async function createConfig(
  request: NextRequest | undefined,
): Promise<NextAuthConfig> {
  const settings = await getSettings()
  const requestHeaders = request?.headers ?? (await headers())
  const oauthOrigin = await getOAuthOrigin(requestHeaders)
  const allowedRegistrationProviders = new Set(
    settings.authProviders
      .filter(
        (p): p is CustomAuthProvider =>
          p.kind === "custom" && !!p.allowRegistration,
      )
      .map((p) => customProviderId(p.name)),
  )
  const providerGroupPermissions = new Map(
    settings.authProviders
      .filter(
        (p): p is CustomAuthProvider =>
          p.kind === "custom" && !!p.groupPermissions,
      )
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      .map((p) => [customProviderId(p.name), p.groupPermissions!]),
  )
  const adapter = KyselyAdapter(
    db,
    providerGroupPermissions,
    allowedRegistrationProviders,
  )
  const inviteKey = request?.nextUrl.pathname.includes("/auth/callback")
    ? (await cookies()).get("st_invite")?.value
    : undefined
  const invite = inviteKey ? await getInvite(inviteKey) : undefined

  const additionalProviders = settings.authProviders.map((provider) => {
    if (provider.kind === "built-in") {
      const providerFactory = Providers[provider.id] as
        | ((config: OAuthUserConfig<unknown>) => OIDCConfig<unknown>)
        | undefined
      if (!providerFactory) {
        const validIds = Object.keys(Providers).join(", ")
        throw new Error(
          `Unknown built-in auth provider "${provider.id}". Valid providers: ${validIds}`,
        )
      }
      return providerFactory({
        clientId: provider.clientId,
        clientSecret: provider.clientSecret,
        ...(provider.issuer && { issuer: provider.issuer }),
      })
    }

    const id = customProviderId(provider.name)
    return {
      id,
      name: provider.name,
      type: provider.type,
      clientId: provider.clientId,
      clientSecret: provider.clientSecret,
      issuer: provider.issuer,
      ...(provider.type === "oidc" && {
        checks: ["pkce" as const, "state" as const],
        idToken: false, // Fetch from userinfo endpoint; ID token claims vary by provider
        ...(provider.groupPermissions && {
          authorization: { params: { scope: "openid profile email groups" } },
        }),
      }),
      profile(profile: Record<string, unknown>) {
        return {
          id: profile["sub"] as string,
          name: profile["name"] as string | undefined,
          email: profile["email"] as string | undefined,
          image: profile["picture"] as string | undefined,
          username:
            (profile["preferred_username"] as string | undefined) ??
            (profile["email"] as string | undefined),
          groups: profile["groups"] as string[] | undefined,
          providerId: id,
        }
      },
    }
  })

  const providers = [credentialsProvider, ...additionalProviders]

  const authUrlHostname = env.AUTH_URL
    ? new URL(env.AUTH_URL).hostname
    : undefined
  // omit domain for localhost since many http clients handle it poorly
  const sessionCookieDomain =
    authUrlHostname && authUrlHostname !== "localhost"
      ? authUrlHostname
      : undefined

  const config: NextAuthConfig = {
    providers: providers as NextAuthConfig["providers"],
    useSecureCookies: oauthOrigin.startsWith("https:"),
    cookies: {
      sessionToken: {
        name: "st_token",
        options: {
          secure: (env.AUTH_URL ?? requestOrigin(requestHeaders)).startsWith(
            "https:",
          ),
          ...(sessionCookieDomain && { domain: sessionCookieDomain }),
        },
      },
    },
    session: {
      maxAge,
    },
    pages: {
      signIn: "/login",
    },
    secret: await readSecretKey(),
    adapter,
    jwt: {
      encode() {
        return ""
      },
      decode() {
        return null
      },
    },
    callbacks: {
      session({ session, user }) {
        return {
          ...session,
          user,
        }
      },
      async signIn({ user, credentials, account, profile }) {
        if (credentials) {
          const sessionToken = randomUUID()
          const sessionExpiry = fromDate(maxAge)
          await adapter.createSession?.({
            sessionToken,
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            userId: user.id!,
            expires: sessionExpiry,
          })
          return true
        }

        if (account) {
          const sessionToken = request?.cookies.get("st_token")?.value
          const session = sessionToken
            ? await adapter.getSessionAndUser?.(sessionToken)
            : null
          const signedIn =
            session && session.session.expires.valueOf() > Date.now()
              ? session
              : null
          const linkedUser = await adapter.getUserByAccount?.({
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          })

          if (signedIn && !linkedUser && isDemoReadOnly(signedIn.user)) {
            return false
          }

          if (invite) {
            if (user.email?.toLowerCase() !== invite.email.toLowerCase()) {
              return false
            }
            if (await isDemoUserLimitExceeded()) {
              return false
            }
          } else {
            const existingUser =
              linkedUser ??
              (user.email ? await adapter.getUserByEmail?.(user.email) : null)
            const isNewUser = !existingUser && !signedIn
            if (
              isNewUser &&
              (!allowedRegistrationProviders.has(account.provider) ||
                (await isDemoUserLimitReached()))
            ) {
              return false
            }
          }

          // Check group membership if group permissions are configured
          const groupPerms = providerGroupPermissions.get(account.provider)
          if (groupPerms) {
            const userGroups = (profile as { groups?: string[] }).groups
            if (userGroups === undefined) {
              console.warn(
                `OIDC provider "${account.provider}" has group permissions configured ` +
                  "but the profile response did not include a 'groups' claim. " +
                  "Ensure your provider is configured to return groups.",
              )
            }
            const hasMatchingGroup = (userGroups ?? []).some(
              (g) => g in groupPerms,
            )
            if (!hasMatchingGroup) {
              return "/auth/denied"
            }
          }

          if (invite) {
            await acceptInvite(invite.email, invite.inviteKey)
            await updateUserByEmail(invite.email, {
              username: invite.email,
              name: "",
            })
            const cookieJar = await cookies()
            cookieJar.delete("st_invite")
          }
        }

        return true
      },
    },
    basePath: "/api/v2/auth",
    trustHost: true,
  }

  if (!invite) {
    return config
  }

  return {
    ...config,
    providers: config.providers.map(
      (provider) =>
        ({
          // We never actually pass a function here
          /* eslint-disable-next-line @typescript-eslint/no-misused-spread */
          ...provider,
          allowDangerousEmailAccountLinking: true,
        }) as OAuth2Config<unknown>,
    ),
  }
}

export const nextAuth = NextAuth(createConfig)

export async function startOAuthSignIn(providerId: string, redirectTo: string) {
  const requestHeaders = await headers()
  const origin = await getOAuthOrigin(requestHeaders)

  const cookieStore = await cookies()
  cookieStore.delete({
    name: "st_token",
    domain: getCookieDomain(requestHeaders.get("Origin")),
  })

  await nextAuth.signIn(
    providerId,
    { redirectTo },
    { redirect_uri: `${origin}/api/v2/auth/callback/${providerId}` },
  )
}

export async function createUserToken(
  usernameOrEmail: string,
  password: string,
) {
  const user = await authenticateUser(usernameOrEmail, password)
  if (!user) {
    throw new CredentialsSignin()
  }

  return createSessionTokenForUserId(user.id)
}

export async function createSessionTokenForUserId(
  userId: UUID,
  sessionMaxAge = maxAge,
) {
  const sessionToken = randomUUID()
  const sessionExpiry = fromDate(sessionMaxAge)

  await db
    .insertInto("session")
    // oxlint-disable-next-line typescript/no-unnecessary-type-assertion -- tsgolint treats the cast as unnecessary but it still narrows the type
    .values({
      sessionToken,
      userId,
      expires: sessionExpiry,
    } as Insertable<DB["session"]>)
    .execute()

  return {
    access_token: sessionToken,
    expires_in: sessionExpiry.valueOf() * 1000 - Date.now(),
    token_type: "bearer",
  }
}

/**
 * AppRouteHandlerFnContext is the context that is passed to the handler as the
 * second argument.
 */
export type AppRouteHandlerFnContext = {
  params: Promise<unknown>
}
/**
 * Handler function for app routes. If a non-Response value is returned, an error
 * will be thrown.
 */
export type AppRouteHandlerFn = (
  /**
   * Incoming request object.
   */
  req: NextRequest,
  /**
   * Context properties on the request (including the parameters if this was a
   * dynamic route).
   */
  ctx: AppRouteHandlerFnContext,
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type
) => void | Response | Promise<void | Response>

export const ACCESS_TOKEN_EXPIRE_DAYS = 10

export async function hashPassword(password: string) {
  return await hash(password)
}

export async function authenticateUser(
  usernameOrEmail: string,
  password: string,
) {
  const user = await getUserByUsernameOrEmail(usernameOrEmail)

  if (!user?.hashedPassword) return null

  if (!(await verifyPassword(user.hashedPassword, password))) {
    return null
  }

  return user
}

export function extractTokenFromHeader(h: ReadonlyHeaders) {
  const bearer = h.get("Authorization")
  if (!bearer) return null

  const match = bearer.match(/Bearer (.*)/)
  if (!match) return null

  const authToken = match[1]
  if (!authToken) return null

  return authToken
}

export function parseBasicAuth(
  authHeader: string | null,
): { username: string; password: string } | null {
  if (!authHeader?.startsWith("Basic ")) return null

  const base64 = authHeader.slice(6)
  const decoded = Buffer.from(base64, "base64").toString("utf-8")
  const colonIndex = decoded.indexOf(":")
  if (colonIndex === -1) return null

  return {
    username: decoded.slice(0, colonIndex),
    password: decoded.slice(colonIndex + 1),
  }
}

export function extractBasicAuthFromUrl(
  url: string,
): { username: string; password: string } | null {
  try {
    const parsedUrl = new URL(url)
    const username = parsedUrl.username
    const password = parsedUrl.password

    if (username && password) {
      return {
        username: decodeURIComponent(username),
        password: decodeURIComponent(password),
      }
    }
    return null
  } catch {
    return null
  }
}

// function extractTokenFromCookie(cookie: RequestCookie | undefined) {
//   if (!cookie) return null

//   return cookie.value
// }

type VerifiedAuthRequest = NextRequest & { auth: Session }

function withAuth(request: NextRequest, user: UserWithPermissions) {
  return Object.assign(request, {
    auth: { user, expires: fromDate(maxAge).toISOString() },
  }) as VerifiedAuthRequest
}

type Credential = {
  user: UserWithPermissions
  scope: Permission[] | null
  demoReadOnly: boolean
}

export type RoutePermission = Permission | "manageSelf"

async function credentialFromHeaders(
  request: NextRequest,
  allowBasicAuth: boolean,
): Promise<Credential | null | undefined> {
  const token = extractTokenFromHeader(request.headers)
  if (token && isApiToken(token)) {
    return getApiTokenUser(token)
  }

  if (!allowBasicAuth) {
    return undefined
  }

  const settings = await getSettings()
  if (!settings.opdsEnabled) {
    return undefined
  }

  const basicCreds =
    parseBasicAuth(request.headers.get("Authorization")) ??
    extractBasicAuthFromUrl(request.url)
  if (!basicCreds) {
    return undefined
  }

  if (isApiToken(basicCreds.password)) {
    const tokenUser = await getApiTokenUser(basicCreds.password)
    if (!tokenUser) {
      return null
    }

    const login = basicCreds.username.toLowerCase()
    const matchesLogin =
      tokenUser.user.username === login || tokenUser.user.email === login

    if (!matchesLogin) {
      return null
    }

    return tokenUser
  }

  const user = await authenticateUser(basicCreds.username, basicCreds.password)
  if (!user?.permissions) {
    return null
  }

  return {
    user: {
      ...user,
      permissions: scopePermissions(user.permissions, READING_SCOPE),
    },
    scope: READING_SCOPE,
    demoReadOnly: isDemoReadOnly(user),
  }
}

function notAuthenticated() {
  return NextResponse.json(
    { message: "Not authenticated" },
    { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
  )
}

type RouteHandler<Params> = (
  request: VerifiedAuthRequest,
  context: { params: Promise<Params> },
) => Promise<Response> | Response

type UnauthorizedHandler<Params> = (
  request: NextRequest,
  context: { params: Promise<Params> },
) => Promise<Response> | Response

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])

export type DemoAccess = "allow" | "block"

function isBlockedInDemo(
  request: NextRequest,
  demoReadOnly: boolean,
  access: DemoAccess | undefined,
) {
  if (!demoReadOnly) return false
  if (access) return access === "block"
  return !SAFE_METHODS.has(request.method)
}

async function withSession<Params>(
  request: NextRequest,
  context: { params: Promise<Params> },
  handler: RouteHandler<Params>,
  on401: UnauthorizedHandler<Params>,
) {
  const token = extractTokenFromHeader(request.headers)
  if (token) {
    request.cookies.set("st_token", token)
  }

  const h = nextAuth.auth(async (request, context) => {
    if (!request.auth?.user) {
      return on401(request, context)
    }

    return handler(request as VerifiedAuthRequest, context)
    // We have to do a cast here because NextAuthResult is
    // typed incorrectly: the `auth` function becmomes async
    // when passed a lazy init function
  }) as unknown as Promise<ReturnType<typeof nextAuth.auth>>

  return (await h)(request, context as never) as Promise<Response>
}

export function withUser<
  Params extends Promise<Record<string, unknown>> = Promise<
    Record<string, unknown>
  >,
>(handler: RouteHandler<Params>): AppRouteHandlerFn {
  return (async (request, context: { params: Promise<Params> }) => {
    const credential = await credentialFromHeaders(request, false)

    if (credential === null) {
      return notAuthenticated()
    }

    if (credential) {
      if (isBlockedInDemo(request, credential.demoReadOnly, undefined)) {
        return demoReadOnlyResponse()
      }

      return handler(withAuth(request, credential.user), context)
    }

    return withSession(
      request,
      context,
      (request, context) => {
        if (
          isBlockedInDemo(request, isDemoReadOnly(request.auth.user), undefined)
        ) {
          return demoReadOnlyResponse()
        }

        return handler(request, context)
      },
      notAuthenticated,
    )
  }) as AppRouteHandlerFn
}

/**
 * @param permission - The permission to check for. An array passes if the user
 *                     holds any one of them.
 * @param allowBasicAuth - Whether to allow basic auth. Required for many OPDS clients.
 */
export function withHasPermission<
  Params extends Promise<Record<string, unknown>> = Promise<
    Record<string, unknown>
  >,
>(
  permission: RoutePermission | RoutePermission[],
  options?: {
    allowBasicAuth?: boolean
    sessionOnly?: boolean
    demo?: DemoAccess
    on401?: UnauthorizedHandler<Params>
  },
) {
  const permissions = Array.isArray(permission) ? permission : [permission]

  const holdsPermission = (
    user: Session["user"] | UserWithPermissions,
    scope: Permission[] | null,
  ) =>
    permissions.some((p) =>
      p === "manageSelf" ? scope === null : user.permissions?.[p],
    )

  const on401 = options?.on401 ?? notAuthenticated

  return (handler: RouteHandler<Params>): AppRouteHandlerFn =>
    (async (request, context: { params: Promise<Params> }) => {
      const token = extractTokenFromHeader(request.headers)
      if (options?.sessionOnly && token && isApiToken(token)) {
        return NextResponse.json(
          { message: "API tokens can't be used here" },
          { status: 403 },
        )
      }

      const credential = await credentialFromHeaders(
        request,
        !!options?.allowBasicAuth,
      )

      if (credential === null) {
        return on401(request, context)
      }

      if (credential) {
        if (isBlockedInDemo(request, credential.demoReadOnly, options?.demo)) {
          return demoReadOnlyResponse()
        }

        if (!holdsPermission(credential.user, credential.scope)) {
          return NextResponse.json({ message: "Forbidden" }, { status: 403 })
        }

        return handler(withAuth(request, credential.user), context)
      }

      return withSession(
        request,
        context,
        (request, context) => {
          if (
            isBlockedInDemo(
              request,
              isDemoReadOnly(request.auth.user),
              options?.demo,
            )
          ) {
            return demoReadOnlyResponse()
          }

          if (!holdsPermission(request.auth.user, null)) {
            return NextResponse.json({ message: "Forbidden" }, { status: 403 })
          }

          return handler(request, context)
        },
        on401,
      )
    }) as AppRouteHandlerFn
}

export function hasPermission(
  permission: Permission,
  user: Session["user"] | undefined,
) {
  return !!user?.permissions?.[permission]
}

export async function getCurrentUser(): Promise<UserWithPermissions | null> {
  const cookieStore = await cookies()
  const authToken =
    cookieStore.get("st_token")?.value ??
    extractTokenFromHeader(await headers())

  if (!authToken) return null

  const sessionAndUser = await adapter.getSessionAndUser?.(authToken)
  if (!sessionAndUser) return null

  return sessionAndUser.user as UserWithPermissions
}

export async function assertAuthenticatedUser() {
  const user = await getCurrentUser()

  if (!user) {
    redirect("/login")
  }

  return user
}

export async function assertHasPermission(permission: Permission) {
  const user = await assertAuthenticatedUser()

  if (!user.permissions[permission]) {
    notFound()
  }

  return user
}
