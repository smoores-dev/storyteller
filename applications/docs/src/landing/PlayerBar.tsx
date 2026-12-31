import clsx from "clsx"
import React, { useEffect, useRef, useState } from "react"

import { Icon } from "./Icon"
import { BOOKS, type Book, bookFile } from "./demo/books"
import type { Demo, DemoState } from "./demo/demo"

import "./PlayerBar.css"

const Thumbnail = ({ book }: { book: Book }) => (
  <img src={bookFile(book, "thumbnail.webp")} alt="" width={66} height={99} />
)

const BookName = ({ book }: { book: Book }) => (
  <span>
    <b lang={book.lang} dir="auto">
      {book.name}
    </b>
    <small>{book.language}</small>
  </span>
)

export function PlayerBar({
  demo,
  state,
}: {
  demo: Demo | null
  state: DemoState
}) {
  const { chosenBook, heard, muted } = state
  const active = state.playing || state.loading
  const silent = !heard && !active
  const quiet = muted || !heard
  const soundLabel = quiet ? "Turn on sound" : "Mute"

  const root = useRef<HTMLDivElement>(null)
  const switcher = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [pointedAt, setPointedAt] = useState<Book | null>(null)
  const named = pointedAt ?? chosenBook

  const pointAt = (book: Book) => {
    setPointedAt(book)
    demo?.prepareBook(book)
  }

  const close = () => {
    if (open) {
      setOpen(false)
      switcher.current?.focus()
    }
  }

  useEffect(() => {
    if (!open) {
      return
    }

    const controller = new AbortController()
    const { signal } = controller
    addEventListener(
      "keydown",
      ({ key }) => {
        if (key === "Escape") {
          setOpen(false)
          switcher.current?.focus()
        }
      },
      { signal },
    )
    addEventListener(
      "pointerdown",
      ({ target }) => {
        if (!root.current?.contains(target as Node)) {
          setOpen(false)
        }
      },
      { signal },
    )
    return () => controller.abort()
  }, [open])

  return (
    <div
      ref={root}
      className={clsx("player", silent && "silent")}
      role="group"
      aria-label="Player"
      onBlur={({ relatedTarget, currentTarget }) => {
        if (relatedTarget && !currentTarget.contains(relatedTarget)) {
          setOpen(false)
        }
      }}
    >
      {!silent && (
        <button
          type="button"
          aria-label={active ? "Pause" : "Play"}
          onClick={() => demo?.togglePlay()}
        >
          <Icon name={active ? "pause" : "play"} />
        </button>
      )}
      <button
        type="button"
        className="sound"
        aria-label={soundLabel}
        title={soundLabel}
        onClick={() => demo?.toggleSound()}
      >
        <Icon name={quiet ? "silence" : "sound"} />
        {silent && <span>Turn on sound</span>}
      </button>
      <button
        ref={switcher}
        type="button"
        className="switcher"
        aria-expanded={open}
        aria-controls="book-list"
        aria-label={`${chosenBook.language}, choose another book and language`}
        onClick={() => setOpen(!open)}
      >
        <Thumbnail book={chosenBook} />
        <span>{chosenBook.language}</span>
        <abbr>{chosenBook.lang.slice(0, 2).toUpperCase()}</abbr>
        <Icon name="down" />
      </button>
      <div
        className="book-list"
        id="book-list"
        role="group"
        aria-label="Book and language"
      >
        {BOOKS.map((book) => (
          <button
            key={book.id}
            type="button"
            aria-pressed={book === chosenBook}
            onPointerEnter={() => pointAt(book)}
            onPointerLeave={() => setPointedAt(null)}
            onFocus={() => pointAt(book)}
            onBlur={() => setPointedAt(null)}
            onClick={() => {
              close()
              void demo?.openBook(book)
            }}
          >
            <Thumbnail book={book} />
            <BookName book={book} />
          </button>
        ))}
        <p className="pointed-at" aria-hidden="true">
          <BookName book={named} />
        </p>
      </div>
    </div>
  )
}
