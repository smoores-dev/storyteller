"use client"

import { type ReactNode, createContext, useContext } from "react"
import { type UseFormReturn } from "react-hook-form"
import { type z } from "zod"

import { Button } from "@storyteller/web-ui/button"

import { cn } from "@v3/_/lib/utils"

import { type UserPreferencesFormSchema } from "@/database/userPreferencesTypes"

import { type PreferenceSectionId } from "./tabs"

export type PreferencesFormType = UseFormReturn<
  z.infer<typeof UserPreferencesFormSchema>
>

export type IsMatch = (section: PreferenceSectionId) => boolean

export type SearchContextValue = {
  query: string
  isMatch: IsMatch
}

export const SearchContext = createContext<SearchContextValue>({
  query: "",
  isMatch: () => false,
})

export function PreferencesSection({
  id,
  children,
}: {
  id: PreferenceSectionId
  children: ReactNode
}) {
  const { query, isMatch } = useContext(SearchContext)
  const matches = isMatch(id)

  if (query && !matches) {
    return null
  }

  return (
    <div
      id={`preferences-${id}`}
      className={cn(
        "max-w-3xl scroll-mt-4 rounded-2xl",
        query && matches && "ring-primary/50 ring-1 ring-offset-0",
      )}
    >
      {children}
    </div>
  )
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T | null
  onChange: (value: T) => void
  options: ReadonlyArray<{ value: T; label: string }>
}) {
  return (
    <div className="bg-muted flex max-w-fit flex-0 rounded-md p-0.5">
      {options.map((option) => (
        <Button
          key={option.value}
          type="button"
          size="sm"
          variant={value === option.value ? "default" : "ghost"}
          className={cn(
            "h-7 shrink rounded-[min(var(--radius-md),8px)]",
            value !== option.value && "text-muted-foreground",
          )}
          onClick={() => {
            onChange(option.value)
          }}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}
