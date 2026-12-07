import { createRoot } from "react-dom/client"

import { AlignmentReviewer } from "./index.tsx"
import { type AlignmentReviewerProps } from "./types.ts"

export * from "./index.tsx"

export type MountedReviewer = {
  update: (props: Partial<AlignmentReviewerProps>) => void
  unmount: () => void
}

export function mount(
  element: HTMLElement,
  props: AlignmentReviewerProps,
): MountedReviewer {
  const root = createRoot(element)
  let current = props
  root.render(<AlignmentReviewer {...current} />)

  return {
    update(next) {
      current = { ...current, ...next }
      root.render(<AlignmentReviewer {...current} />)
    },
    unmount() {
      root.unmount()
    },
  }
}
