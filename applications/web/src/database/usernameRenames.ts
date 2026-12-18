import { sql } from "kysely"

import { type UsernameRenameNotice } from "@/announcement-builtins"
import { type UUID } from "@/uuid"

import { db } from "./connection"

export function renamedSuffix(userId: string) {
  return `-renamed-${userId.slice(0, 8)}`
}

function renamedUsersQuery() {
  return db
    .selectFrom("user")
    .select(["id", "email", "username"])
    .where(sql<boolean>`username LIKE '%-renamed-' || substr(id, 1, 8)`)
    .orderBy("email")
}

function toNotice(row: {
  id: string
  email: string
  username: string | null
}): UsernameRenameNotice | null {
  const suffix = renamedSuffix(row.id)
  if (!row.username?.endsWith(suffix)) {
    return null
  }

  return {
    userId: row.id,
    email: row.email,
    oldUsername: row.username.slice(0, -suffix.length),
    newUsername: row.username,
  }
}

export async function getUsernameRenames(): Promise<UsernameRenameNotice[]> {
  const rows = await renamedUsersQuery().execute()
  return rows.flatMap((row) => toNotice(row) ?? [])
}

export async function getPendingUsernameRename(
  userId: UUID,
): Promise<UsernameRenameNotice | null> {
  const row = await renamedUsersQuery()
    .where("id", "=", userId)
    .executeTakeFirst()
  return row ? toNotice(row) : null
}
