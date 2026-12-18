import { NextResponse } from "next/server"

import {
  extractTokenFromHeader,
  hashPassword,
  withHasPermission,
} from "@/auth/auth"
import {
  IdentifierTakenError,
  ProfileUpdateSchema,
  type UserPermissionSet,
  deleteUserSessions,
  getUser,
  updateUser,
} from "@/database/users"
import { env } from "@/env"

export const dynamic = "force-dynamic"

/**
 * @summary Get the current user details
 * @desc '
 */
export const GET = withHasPermission("manageSelf")((request) => {
  const user = request.auth.user

  return Response.json({
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    permissions: {
      bookCreate: user.permissions?.bookCreate ?? false,
      bookDelete: user.permissions?.bookDelete ?? false,
      bookDownload: user.permissions?.bookDownload ?? false,
      bookList: user.permissions?.bookList ?? false,
      bookProcess: user.permissions?.bookProcess ?? false,
      bookRead: user.permissions?.bookRead ?? false,
      bookUpdate: user.permissions?.bookUpdate ?? false,
      collectionCreate: user.permissions?.collectionCreate ?? false,
      inviteDelete: user.permissions?.inviteDelete ?? false,
      inviteList: user.permissions?.inviteList ?? false,
      settingsUpdate: user.permissions?.settingsUpdate ?? false,
      userCreate: user.permissions?.userCreate ?? false,
      userDelete: user.permissions?.userDelete ?? false,
      userList: user.permissions?.userList ?? false,
      userRead: user.permissions?.userRead ?? false,
      userUpdate: user.permissions?.userUpdate ?? false,
      userPasswordReset: user.permissions?.userPasswordReset ?? false,
    } satisfies UserPermissionSet,
  })
})

/**
 * @summary Update the current user's profile
 * @desc Only username, email, name and password can be changed. Needs a signed-in session, API tokens are refused.
 */
export const PUT = withHasPermission("manageSelf", { sessionOnly: true })(
  async (request) => {
    if (env.STORYTELLER_DEMO_MODE) {
      return new Response(null, { status: 403 })
    }

    const parsed = ProfileUpdateSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid profile" }, { status: 400 })
    }

    const user = request.auth.user
    const { password, ...profile } = parsed.data

    try {
      await updateUser(user.id, {
        ...profile,
        ...(password && { hashedPassword: await hashPassword(password) }),
      })
    } catch (e) {
      if (e instanceof IdentifierTakenError) {
        return NextResponse.json(
          { error: e.message, field: e.field },
          { status: 409 },
        )
      }

      throw e
    }

    if (password) {
      await deleteUserSessions(
        user.id,
        request.cookies.get("st_token")?.value ??
          extractTokenFromHeader(request.headers),
      )
    }

    const updated = await getUser(user.id)

    if (!updated) {
      return new Response(null, { status: 500 })
    }

    return Response.json({
      id: updated.id,
      name: updated.name,
      username: updated.username,
      email: updated.email,
      permissions: {
        bookCreate: updated.permissions.bookCreate,
        bookDelete: updated.permissions.bookDelete,
        bookDownload: updated.permissions.bookDownload,
        bookList: updated.permissions.bookList,
        bookProcess: updated.permissions.bookProcess,
        bookRead: updated.permissions.bookRead,
        bookUpdate: updated.permissions.bookUpdate,
        collectionCreate: updated.permissions.collectionCreate,
        inviteDelete: updated.permissions.inviteDelete,
        inviteList: updated.permissions.inviteList,
        settingsUpdate: updated.permissions.settingsUpdate,
        userCreate: updated.permissions.userCreate,
        userDelete: updated.permissions.userDelete,
        userList: updated.permissions.userList,
        userRead: updated.permissions.userRead,
        userUpdate: updated.permissions.userUpdate,
        userPasswordReset: updated.permissions.userPasswordReset,
      } satisfies UserPermissionSet,
    })
  },
)
