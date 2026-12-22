"use client"

import { ImportRulesSection, ScanControlsSection } from "./files-tab"
import { type ScheduleInterval } from "./schedule-interval"

export function FilesPage({ interval }: { interval: ScheduleInterval }) {
  return (
    <div className="space-y-6">
      <ImportRulesSection />
      <ScanControlsSection interval={interval} />
    </div>
  )
}
