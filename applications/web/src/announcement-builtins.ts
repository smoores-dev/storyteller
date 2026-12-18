export type Announcement = {
  key: string
  // limit to beta/prerelease builds (see BETA_TAGS in versions.ts)
  onlyBeta?: boolean
  permission?: "settingsUpdate"
}

export const ANNOUNCEMENTS: readonly Announcement[] = [
  { key: "v3-beta-welcome", onlyBeta: true },
]

// the userSettings name under which a dismissal is recorded
export function dismissalKey(key: string): string {
  return `announcement.dismissed.${key}`
}
