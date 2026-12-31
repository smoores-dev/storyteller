import React from "react"

import { BOOKS, type BookKind, bookFile } from "./demo/books"

import "./Book3D.css"

export function Book3D({ kind }: { kind: BookKind }) {
  const [book] = BOOKS

  return (
    <div className={`slab ${kind}`} data-book={book.id}>
      <div className="turn">
        <img
          className="front"
          src={bookFile(book, `${kind}.webp`)}
          alt=""
          width={640}
          height={kind === "ebook" ? 958 : 640}
        />
        <i className="back-cover" />
        <i className="fore-edge" />
        <i className="top-edge" />
        <i className="bottom-edge" />
        <div className="spine">
          <span>{book.spine[kind]}</span>
        </div>
        {kind === "audiobook" && (
          <i className="disc">
            <b />
          </i>
        )}
      </div>
    </div>
  )
}
