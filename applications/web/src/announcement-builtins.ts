export type UsernameRenameNotice = {
  userId: string
  email: string
  oldUsername: string
  newUsername: string
}

export type Announcement = {
  key: string
  // limit to beta/prerelease builds (see BETA_TAGS in versions.ts)
  onlyBeta?: boolean
  permission?: "settingsUpdate"
  renames?: UsernameRenameNotice[]
}

export const ANNOUNCEMENTS: readonly Announcement[] = [
  { key: "v3-beta-welcome", onlyBeta: true },
  { key: "whisper-aligner-removed", permission: "settingsUpdate" },
]

export const USERNAMES_RENAMED_KEY = "usernames-renamed"
export const USERNAME_RENAMED_KEY = "username-renamed"

// the userSettings name under which a dismissal is recorded
export function dismissalKey(key: string): string {
  return `announcement.dismissed.${key}`
}
