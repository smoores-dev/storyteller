import { type EncryptedSettingKey } from "@/database/settingsTypes"

export type UsernameRenameNotice = {
  userId: string
  email: string
  oldUsername: string
  newUsername: string
}

export type UnreadableSecret =
  | { setting: EncryptedSettingKey }
  | { setting: "authProviders"; provider: string }

export type Announcement = {
  key: string
  // limit to beta/prerelease builds (see BETA_TAGS in versions.ts)
  onlyBeta?: boolean
  permission?: "settingsUpdate"
  renames?: UsernameRenameNotice[]
  unreadableSecrets?: UnreadableSecret[]
}

export const V3_RELEASED_KEY = "v3-released"
export const V3_ANNOUNCEMENT_URL =
  "https://storyteller.sh/blog/20270101_new_year_new_storyteller"

export const ANNOUNCEMENTS: readonly Announcement[] = [
  { key: V3_RELEASED_KEY, onlyBeta: true, permission: "settingsUpdate" },
  {
    key: "whisper-aligner-removed",
    onlyBeta: true,
    permission: "settingsUpdate",
  },
]

export const USERNAMES_RENAMED_KEY = "usernames-renamed"
export const USERNAME_RENAMED_KEY = "username-renamed"
export const SECRET_KEY_CHANGED_KEY = "secret-key-changed"

// the userSettings name under which a dismissal is recorded
export function dismissalKey(key: string): string {
  return `announcement.dismissed.${key}`
}
