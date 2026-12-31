export const MODES = ["read", "listen", "both"] as const
export type Mode = (typeof MODES)[number]

export const PLACES = ["ereader", "watch", "tv", "browser"] as const
export type Place = (typeof PLACES)[number]

export type SceneId =
  | "open"
  | "sync"
  | "phone"
  | "places"
  | "library"
  | "covers"
  | "shelf"
  | "report"
  | "invite"
  | "apps"
  | "setup"

export type PartId = Exclude<SceneId, "places"> | Place
