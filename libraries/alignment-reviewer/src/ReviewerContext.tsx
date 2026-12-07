"use client"

import { type ReactNode, createContext, useContext } from "react"

import { type ReviewerFetchers } from "./types.ts"

export type Reviewer = ReviewerFetchers & {
  bookKey: string
  storageKeyPrefix: string | null
}

const ReviewerContext = createContext<Reviewer | null>(null)

export function ReviewerProvider({
  value,
  children,
}: {
  value: Reviewer
  children: ReactNode
}) {
  return <ReviewerContext value={value}>{children}</ReviewerContext>
}

export function useReviewer(): Reviewer {
  const reviewer = useContext(ReviewerContext)
  if (!reviewer) {
    throw new Error("useReviewer must be used inside an AlignmentReviewer")
  }
  return reviewer
}
