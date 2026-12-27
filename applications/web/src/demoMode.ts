import { type UserPermissionSet } from "@/database/users"
import { DEMO_READ_ONLY_CODE } from "@/demoReadOnlyCode"
import { env } from "@/env"

export const DEMO_MAX_USERS = 2

type DemoSubject = {
  permissions: Pick<UserPermissionSet, "userCreate"> | null
}

export function isDemoReadOnly(user: DemoSubject): boolean {
  return env.STORYTELLER_DEMO_MODE && !user.permissions?.userCreate
}

export function demoReadOnlyResponse() {
  return Response.json(
    {
      code: DEMO_READ_ONLY_CODE,
      message: "This is a demo server, changes are disabled",
    },
    { status: 403 },
  )
}
