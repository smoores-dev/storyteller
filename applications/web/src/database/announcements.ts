import {
  ANNOUNCEMENTS,
  type Announcement,
  USERNAMES_RENAMED_KEY,
  USERNAME_RENAMED_KEY,
  dismissalKey,
} from "@/announcement-builtins"
import { isDemoReadOnly } from "@/demoMode"
import { BETA_TAGS, getCurrentVersion } from "@/versions"

import { getUserSettings } from "./userSettings"
import { getPendingUsernameRename, getUsernameRenames } from "./usernameRenames"
import { type UserWithPermissions } from "./users"

function isBetaBuild(): boolean {
  const version = getCurrentVersion()
  return BETA_TAGS.some((tag) => version.includes(tag))
}

export async function getPendingAnnouncements(
  user: UserWithPermissions,
): Promise<Announcement[]> {
  if (isDemoReadOnly(user)) return []

  const settings = await getUserSettings(user.id)
  const beta = isBetaBuild()
  const isDismissed = (key: string) => !!settings[dismissalKey(key)]

  const pending = ANNOUNCEMENTS.filter((announcement) => {
    if (announcement.onlyBeta && !beta) return false
    if (announcement.permission && !user.permissions[announcement.permission]) {
      return false
    }
    return !isDismissed(announcement.key)
  })

  if (user.permissions.settingsUpdate && !isDismissed(USERNAMES_RENAMED_KEY)) {
    const renames = await getUsernameRenames()
    if (renames.length) {
      pending.push({
        key: USERNAMES_RENAMED_KEY,
        permission: "settingsUpdate",
        renames,
      })
    }
  }

  if (!isDismissed(USERNAME_RENAMED_KEY)) {
    const rename = await getPendingUsernameRename(user.id)
    if (rename) {
      pending.push({ key: USERNAME_RENAMED_KEY, renames: [rename] })
    }
  }

  return pending
}
