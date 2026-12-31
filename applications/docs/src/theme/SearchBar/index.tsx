import { useLocation } from "@docusaurus/router"
import useBaseUrl from "@docusaurus/useBaseUrl"
import useIsBrowser from "@docusaurus/useIsBrowser"
import SearchBar from "@theme-original/SearchBar"
import React, { type ComponentProps, useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"

type Props = ComponentProps<typeof SearchBar>

function SearchBarOnDemand(props: Props) {
  const [wanted, setWanted] = useState(false)
  const [ready, setReady] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLDivElement>(null)
  const isBrowser = useIsBrowser()
  const isMac = isBrowser && navigator.platform.startsWith("Mac")

  useEffect(() => {
    const controller = new AbortController()
    addEventListener(
      "keydown",
      (event) => {
        if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault()
          field.current?.focus()
        }
      },
      { signal: controller.signal },
    )
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const input = search.current?.querySelector("input")
    if (!input) {
      return
    }

    const observer = new MutationObserver(() => {
      if (input.disabled || !field.current) {
        return
      }

      observer.disconnect()
      const typed = field.current.value
      const isFocused = document.activeElement === field.current
      flushSync(() => setReady(true))
      input.value = typed

      if (isFocused) {
        input.focus()
        input.dispatchEvent(new Event("input", { bubbles: true }))
      }
    })
    observer.observe(input, { attributeFilter: ["disabled"] })
    return () => observer.disconnect()
  }, [wanted])

  return (
    <>
      {!ready && (
        <div className="navbar__search">
          <input
            ref={field}
            type="search"
            className="navbar__search-input search-bar"
            placeholder={isMac ? "Search ⌘+K" : "Search Ctrl+K"}
            aria-label="Search"
            onFocus={() => setWanted(true)}
          />
        </div>
      )}
      {wanted && (
        <div ref={search} style={{ display: ready ? "contents" : "none" }}>
          <SearchBar {...props} />
        </div>
      )}
    </>
  )
}

export default function SearchBarWrapper(props: Props) {
  const { pathname } = useLocation()
  const home = useBaseUrl("/")
  return pathname === home ? (
    <SearchBarOnDemand {...props} />
  ) : (
    <SearchBar {...props} />
  )
}
