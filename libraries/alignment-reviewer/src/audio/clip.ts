export type Clip = {
  track: string
  start?: number
  end?: number
  label: string
  sublabel?: string
}

export function clipKey(clip: Clip): string {
  return `${clip.track}|${clip.start ?? ""}|${clip.end ?? ""}`
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00"
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = String(total % 60).padStart(2, "0")
  if (hours === 0) return `${minutes}:${rest}`
  return `${hours}:${String(minutes).padStart(2, "0")}:${rest}`
}
