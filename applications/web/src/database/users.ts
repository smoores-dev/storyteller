import { type Selectable, type Transaction, type Updateable } from "kysely"
import { jsonObjectFrom } from "kysely/helpers/sqlite"
import { z } from "zod"

import { DEMO_MAX_USERS } from "@/demoMode"
import { env } from "@/env"
import { type UUID } from "@/uuid"

import { db } from "./connection"
import { type DB } from "./schema"
import { getDefaultStatus } from "./statuses"

export type UserPermission = Selectable<DB["userPermission"]>
export type UserPermissionUpdate = Updateable<DB["userPermission"]>

export type UserPermissionSet = Omit<
  UserPermission,
  "uuid" | "id" | "createdAt" | "updatedAt" | "epoch"
>

export type Permission = keyof UserPermissionSet

export type User = Selectable<DB["user"]>
export type UserUpdate = Updateable<DB["user"]>

export const ProfileUpdateSchema = z.strictObject({
  username: z.string().trim().min(1).optional(),
  email: z.string().trim().pipe(z.email()).optional(),
  name: z.string().trim().optional(),
  password: z.string().min(1).optional(),
})

export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>

export type UserWithPermissions = NonNullable<
  Awaited<ReturnType<typeof getUser>>
>

export async function getUserByUsernameOrEmail(
  usernameOrEmail: string,
  tr?: Transaction<DB>,
) {
  const row = await (tr ?? db)
    .selectFrom("user")
    .selectAll("user")
    .select((eb) => [
      jsonObjectFrom(
        eb
          .selectFrom("userPermission")
          .select([
            "bookCreate",
            "bookDelete",
            "bookRead",
            "bookProcess",
            "bookDownload",
            "bookUpdate",
            "bookList",
            "collectionCreate",
            "inviteList",
            "inviteDelete",
            "userCreate",
            "userList",
            "userRead",
            "userDelete",
            "userUpdate",
            "userPasswordReset",
            "settingsUpdate",
          ])
          .whereRef("user.userPermissionUuid", "=", "userPermission.uuid"),
      ).as("permissions"),
    ])
    .where((eb) =>
      eb.or([
        eb("username", "=", usernameOrEmail.toLowerCase()),
        eb("email", "=", usernameOrEmail.toLowerCase()),
      ]),
    )
    .executeTakeFirst()

  return row ?? null
}

export async function getUserByAccount(
  providerAccountId: string,
  provider: string,
) {
  const row = await db
    .selectFrom("user")
    .innerJoin("account", "user.id", "account.userId")
    .selectAll("user")
    .select((eb) => [
      jsonObjectFrom(
        eb
          .selectFrom("userPermission")
          .select([
            "bookCreate",
            "bookDelete",
            "bookRead",
            "bookProcess",
            "bookDownload",
            "bookUpdate",
            "bookList",
            "collectionCreate",
            "inviteList",
            "inviteDelete",
            "userCreate",
            "userList",
            "userRead",
            "userDelete",
            "userUpdate",
            "userPasswordReset",
            "settingsUpdate",
          ])
          .whereRef("user.userPermissionUuid", "=", "userPermission.uuid"),
      ).as("permissions"),
    ])
    .where("account.providerAccountId", "=", providerAccountId)
    .where("account.provider", "=", provider)
    .executeTakeFirst()

  return row ?? null
}

export async function getUser(id: UUID, tr?: Transaction<DB>) {
  const row = await (tr ?? db)
    .selectFrom("user")
    .selectAll("user")
    .select((eb) => [
      jsonObjectFrom(
        eb
          .selectFrom("userPermission")
          .select([
            "bookCreate",
            "bookDelete",
            "bookRead",
            "bookProcess",
            "bookDownload",
            "bookUpdate",
            "bookList",
            "collectionCreate",
            "inviteList",
            "inviteDelete",
            "userCreate",
            "userList",
            "userRead",
            "userDelete",
            "userUpdate",
            "userPasswordReset",
            "settingsUpdate",
          ])
          .whereRef("user.userPermissionUuid", "=", "userPermission.uuid"),
      )
        .$notNull()
        .as("permissions"),
    ])
    .where("id", "=", id)
    .executeTakeFirst()

  return row ?? null
}

export async function getUsers() {
  const rows = await db
    .selectFrom("user")
    .selectAll("user")
    .select((eb) => [
      jsonObjectFrom(
        eb
          .selectFrom("userPermission")
          .select([
            "bookCreate",
            "bookDelete",
            "bookRead",
            "bookProcess",
            "bookDownload",
            "bookUpdate",
            "bookList",
            "collectionCreate",
            "inviteList",
            "inviteDelete",
            "userCreate",
            "userList",
            "userRead",
            "userDelete",
            "userUpdate",
            "userPasswordReset",
            "settingsUpdate",
          ])
          .whereRef("user.userPermissionUuid", "=", "userPermission.uuid"),
      ).as("permissions"),
    ])
    .where((eb) =>
      eb.or([
        eb("user.inviteKey", "is", null),
        eb("user.inviteAccepted", "is not", null),
      ]),
    )
    .execute()

  return rows
}

export async function createAdminUser(
  username: string,
  name: string,
  email: string,
  hashedPassword: string,
) {
  await db.transaction().execute(async (tr) => {
    const { uuid } = await tr
      .insertInto("userPermission")
      .columns([
        "bookCreate",
        "bookDelete",
        "bookRead",
        "bookProcess",
        "bookDownload",
        "bookUpdate",
        "bookList",
        "collectionCreate",
        "inviteList",
        "inviteDelete",
        "userCreate",
        "userList",
        "userRead",
        "userDelete",
        "userUpdate",
        "userPasswordReset",
        "settingsUpdate",
      ])
      .expression((eb) =>
        tr
          .selectNoFrom([
            eb.lit(1).as("bookCreate"),
            eb.lit(1).as("bookDelete"),
            eb.lit(1).as("bookRead"),
            eb.lit(1).as("bookProcess"),
            eb.lit(1).as("bookDownload"),
            eb.lit(1).as("bookUpdate"),
            eb.lit(1).as("bookList"),
            eb.lit(1).as("collectionCreate"),
            eb.lit(1).as("inviteList"),
            eb.lit(1).as("inviteDelete"),
            eb.lit(1).as("userCreate"),
            eb.lit(1).as("userList"),
            eb.lit(1).as("userRead"),
            eb.lit(1).as("userDelete"),
            eb.lit(1).as("userUpdate"),
            eb.lit(1).as("userPasswordReset"),
            eb.lit(1).as("settingsUpdate"),
          ])
          .where((web) =>
            web.not(
              web.exists(web.selectFrom("userPermission").select(["uuid"])),
            ),
          ),
      )
      .returning(["uuid"])
      .executeTakeFirstOrThrow()

    await tr
      .insertInto("user")
      .values({
        username: username.toLowerCase(),
        name,
        email,
        hashedPassword,
        userPermissionUuid: uuid,
      })
      .execute()
  })
}

export async function deleteUser(userId: UUID) {
  await db.transaction().execute(async (tr) => {
    await tr.deleteFrom("position").where("userId", "=", userId).execute()

    await tr.deleteFrom("account").where("userId", "=", userId).execute()

    await tr.deleteFrom("session").where("userId", "=", userId).execute()

    await tr.deleteFrom("bookToStatus").where("userId", "=", userId).execute()

    await tr
      .deleteFrom("collectionToUser")
      .where("userId", "=", userId)
      .execute()

    const { userPermissionUuid } = await tr
      .selectFrom("user")
      .select(["userPermissionUuid"])
      .where("id", "=", userId)
      .executeTakeFirstOrThrow()

    await tr.deleteFrom("user").where("id", "=", userId).execute()

    await tr
      .deleteFrom("userPermission")
      .where("uuid", "=", userPermissionUuid)
      .execute()
  })
}

export class DemoUserLimitError extends Error {
  constructor() {
    super(`Demo servers are limited to ${DEMO_MAX_USERS} users`)
    this.name = "DemoUserLimitError"
  }
}

async function countUsers(tr?: Transaction<DB>) {
  const { count } = await (tr ?? db)
    .selectFrom("user")
    .select((eb) => eb.fn.countAll<number>().as("count"))
    .executeTakeFirstOrThrow()

  return count
}

export async function isDemoUserLimitReached(tr?: Transaction<DB>) {
  return env.STORYTELLER_DEMO_MODE && (await countUsers(tr)) >= DEMO_MAX_USERS
}

export async function isDemoUserLimitExceeded(tr?: Transaction<DB>) {
  return env.STORYTELLER_DEMO_MODE && (await countUsers(tr)) > DEMO_MAX_USERS
}

export async function createUser(
  email: string,
  inviteKey: string,
  permissions: UserPermissionSet,
) {
  await db.transaction().execute(async (tr) => {
    if (await isDemoUserLimitReached(tr)) {
      throw new DemoUserLimitError()
    }

    if (await isIdentifierTaken(email, null, tr)) {
      throw new IdentifierTakenError("email")
    }

    const { uuid } = await tr
      .insertInto("userPermission")
      .values(permissions)
      .returning(["uuid as uuid"])
      .executeTakeFirstOrThrow()

    const { userId } = await tr
      .insertInto("user")
      .values({
        email,
        inviteKey,
        userPermissionUuid: uuid,
      })
      .returning(["id as userId"])
      .executeTakeFirstOrThrow()

    const defaultStatus = await getDefaultStatus(tr)

    if (defaultStatus) {
      await tr
        .insertInto("bookToStatus")
        .columns(["bookUuid", "userId", "statusUuid"])
        .expression((eb) =>
          eb
            .selectFrom("book")
            .select((eb) => [
              "book.uuid",
              eb.val(userId).as("userId"),
              eb.val(defaultStatus.uuid).as("statusUuid"),
            ]),
        )
        .execute()
    }
  })
}

export class IdentifierTakenError extends Error {
  field: "username" | "email"

  constructor(field: "username" | "email") {
    super(`That ${field} is already used by another account`)
    this.name = "IdentifierTakenError"
    this.field = field
  }
}

export async function isIdentifierTaken(
  identifier: string,
  ownerId: UUID | null,
  tr?: Transaction<DB>,
) {
  const lowered = identifier.toLowerCase()
  let query = (tr ?? db)
    .selectFrom("user")
    .select("id")
    .where((eb) =>
      eb.or([
        eb(eb.fn("lower", ["username"]), "=", lowered),
        eb(eb.fn("lower", ["email"]), "=", lowered),
      ]),
    )
  if (ownerId) {
    query = query.where("id", "!=", ownerId)
  }

  return !!(await query.executeTakeFirst())
}

export async function updateUserByEmail(email: string, update: UserUpdate) {
  return await db.transaction().execute(async (tr) => {
    const existingUser = await tr
      .selectFrom("user")
      .select(["id", "username", "name", "email", "hashedPassword"])
      .where("email", "=", email)
      .executeTakeFirst()
    if (!existingUser) {
      throw new Error(
        `Failed to update user, no user exists with email ${email}`,
      )
    }

    if (
      update.username &&
      (await isIdentifierTaken(update.username, existingUser.id, tr))
    ) {
      throw new IdentifierTakenError("username")
    }

    if (
      update.email &&
      (await isIdentifierTaken(update.email, existingUser.id, tr))
    ) {
      throw new IdentifierTakenError("email")
    }

    if (!existingUser.hashedPassword && update.hashedPassword) {
      await createCredentialsAccount(
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        update.username ?? existingUser.username!,
        update.name ?? existingUser.name,
        update.email ?? existingUser.email,
        update.hashedPassword,
        tr,
      )
    }

    await tr
      .updateTable("user")
      .set({
        ...update,
        ...(update.username && { username: update.username.toLowerCase() }),
      })
      .where("email", "=", email)
      .execute()

    return existingUser.id
  })
}

export async function deleteUserSessions(
  userId: UUID,
  keepSessionToken?: string | null,
) {
  let query = db.deleteFrom("session").where("userId", "=", userId)
  if (keepSessionToken) {
    query = query.where("sessionToken", "!=", keepSessionToken)
  }

  await query.execute()
}

export async function updateUser(id: UUID, update: UserUpdate) {
  await db.transaction().execute(async (tr) => {
    const existingUser = await getUser(id, tr)
    if (!existingUser) {
      throw new Error(`Failed to update user, no user exists with id ${id}`)
    }

    if (update.username && (await isIdentifierTaken(update.username, id, tr))) {
      throw new IdentifierTakenError("username")
    }

    if (update.email && (await isIdentifierTaken(update.email, id, tr))) {
      throw new IdentifierTakenError("email")
    }

    if (!existingUser.hashedPassword && update.hashedPassword) {
      await createCredentialsAccount(
        // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        update.username ?? existingUser.username!,
        update.name ?? existingUser.name,
        update.email ?? existingUser.email,
        update.hashedPassword,
        tr,
      )
    }

    await tr
      .updateTable("user")
      .set({
        ...update,
        ...(update.username && { username: update.username.toLowerCase() }),
      })
      .where("id", "=", id)
      .execute()
  })
}

export async function acceptInvite(email: string, inviteKey: string) {
  await db
    .updateTable("user")
    .set({ inviteAccepted: new Date() })
    .where("email", "=", email)
    .where("inviteKey", "=", inviteKey)
    .where("inviteAccepted", "is", null)
    .returning("id as id")
    .executeTakeFirstOrThrow()
}

export async function createCredentialsAccount(
  username: string,
  name: string | null,
  email: string,
  hashedPassword: string,
  tr?: Transaction<DB>,
) {
  async function callback(tr: Transaction<DB>) {
    const { id } = await tr
      .selectFrom("user")
      .select("id")
      .where("email", "=", email)
      .executeTakeFirstOrThrow()

    if (await isIdentifierTaken(username, id, tr)) {
      throw new IdentifierTakenError("username")
    }

    await tr
      .updateTable("user")
      .set({ username: username.toLowerCase(), name, hashedPassword })
      .where("id", "=", id)
      .execute()

    await tr
      .insertInto("account")
      .values({
        userId: id,
        type: "credentials",
        provider: "credentials",
        providerAccountId: id,
      })
      .execute()
  }
  if (tr) {
    await callback(tr)
    return
  }

  await db.transaction().execute(callback)
}

export async function getAccounts(id: UUID) {
  return db
    .selectFrom("account")
    .select(["account.provider", "account.providerAccountId"])
    .where("account.userId", "=", id)
    .execute()
}

export async function deleteAccounts(userId: UUID, provider: string) {
  await db
    .deleteFrom("account")
    .where("account.userId", "=", userId)
    .where("account.provider", "=", provider)
    .execute()
}

export async function getInvites(): Promise<
  { email: string; inviteKey: string }[]
> {
  const results = await db
    .selectFrom("user")
    .select(["user.email", "user.inviteKey"])
    .where("user.inviteKey", "is not", null)
    .where("user.inviteAccepted", "is", null)
    .execute()

  return results as { email: string; inviteKey: string }[]
}

export async function getInvite(key: string) {
  const row = await db
    .selectFrom("user")
    .select(["user.email", "user.inviteKey"])
    .where("user.inviteKey", "=", key)
    .where("user.inviteAccepted", "is", null)
    .executeTakeFirst()

  return row as { email: string; inviteKey: string } | undefined
}

export async function verifyInvite(email: string, inviteKey: string) {
  if (await isDemoUserLimitExceeded()) return false

  const row = await db
    .selectFrom("user")
    .select(["user.id"])
    .where("user.inviteKey", "=", inviteKey)
    .where("user.inviteAccepted", "is", null)
    .where("user.email", "=", email)
    .executeTakeFirst()

  return !!row
}

export async function deleteInvite(key: string) {
  const user = await db
    .selectFrom("user")
    .select(["id"])
    .where("inviteKey", "=", key)
    .executeTakeFirst()
  if (!user?.id) return
  await db.deleteFrom("bookToStatus").where("userId", "=", user.id).execute()
  await db.deleteFrom("account").where("userId", "=", user.id).execute()
  await db.deleteFrom("session").where("userId", "=", user.id).execute()
  await db.deleteFrom("user").where("inviteKey", "=", key).execute()
}

export async function updateUserPermissions(
  userUuid: UUID,
  permissions: UserPermissionUpdate,
) {
  await db.transaction().execute(async (tr) => {
    const { userPermissionUuid } = await tr
      .selectFrom("userPermission")
      .select(["userPermission.uuid as userPermissionUuid"])
      .innerJoin("user", "user.userPermissionUuid", "userPermission.uuid")
      .where("user.id", "=", userUuid)
      .executeTakeFirstOrThrow()

    await tr
      .updateTable("userPermission")
      .set({
        bookCreate: !!permissions.bookCreate,
        bookUpdate: !!permissions.bookUpdate,
        bookList: !!permissions.bookList,
        bookDelete: !!permissions.bookDelete,
        bookDownload: !!permissions.bookDownload,
        bookRead: !!permissions.bookRead,
        bookProcess: !!permissions.bookProcess,
        collectionCreate: !!permissions.collectionCreate,
        inviteDelete: !!permissions.inviteDelete,
        inviteList: !!permissions.inviteList,
        settingsUpdate: !!permissions.settingsUpdate,
        userCreate: !!permissions.userCreate,
        userList: !!permissions.userList,
        userRead: !!permissions.userRead,
        userDelete: !!permissions.userDelete,
        userUpdate: !!permissions.userUpdate,
        userPasswordReset: !!permissions.userPasswordReset,
      })
      .where("uuid", "=", userPermissionUuid)
      .execute()
  })
}
