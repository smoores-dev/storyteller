import clsx from "clsx"
import React, { useState } from "react"

import type { Book } from "./demo/books"

import "./Pictures.css"

const SMALL = "(max-width: 599px), (max-height: 519px)"

const Shot = ({
  name,
  alt,
  size: [width, height],
  small = true,
}: {
  name: string
  alt: string
  size: [number, number]
  small?: boolean
}) => {
  const [loaded, setLoaded] = useState(false)

  return (
    <>
      {["light", "dark"].map((theme) => (
        <picture
          key={theme}
          className={clsx(`only-${theme}`, loaded && "loaded")}
        >
          {small && (
            <source
              media={SMALL}
              srcSet={`/landing/${name}-${theme}-small.webp`}
            />
          )}
          <img
            src={`/landing/${name}-${theme}-large.webp`}
            alt={alt}
            width={width}
            height={height}
            loading="lazy"
            onLoad={() => setLoaded(true)}
          />
        </picture>
      ))}
    </>
  )
}

function BookShot({
  book,
  name,
  describe,
  size,
}: {
  book: Book
  name: string
  describe: (book: Book) => string
  size: [number, number]
}) {
  const [stack, setStack] = useState([book])
  if (stack[stack.length - 1] !== book) {
    setStack([...stack.filter((other) => other !== book), book])
  }

  return (
    <>
      {stack.map((each) => (
        <Shot
          key={each.id}
          name={`${each.id}/${name}`}
          alt={describe(each)}
          size={size}
        />
      ))}
    </>
  )
}

export function Pictures({ book, wanted }: { book: Book; wanted: boolean }) {
  return (
    <>
      <div className="layer picture" data-layer="library">
        {wanted && (
          <BookShot
            book={book}
            name="library"
            describe={({ description }) =>
              `A Storyteller library full of old books, with ${description} among them`
            }
            size={[1600, 1215]}
          />
        )}
        <i className="card-gap" />
      </div>
      <div className="layer picture" data-layer="covers">
        {wanted && (
          <BookShot
            book={book}
            name="covers"
            describe={({ description }) =>
              `Choosing a new cover for ${description} from dozens of results`
            }
            size={[1600, 1152]}
          />
        )}
      </div>
      <div className="layer picture" data-layer="shelf">
        {wanted && (
          <Shot
            name="shelf"
            alt="Books that are still to be read and have at most 350 pages, with a button to save them as a shelf"
            size={[1600, 1189]}
          />
        )}
      </div>
      <div className="layer picture" data-layer="report">
        {wanted && (
          <BookShot
            book={book}
            name="report"
            describe={({ description }) =>
              `A report on how well ${description} was synced`
            }
            size={[1600, 1153]}
          />
        )}
      </div>
      <div className="layer picture" data-layer="invite">
        {wanted && (
          <Shot
            name="invite"
            alt="Inviting someone, and choosing what they may do"
            size={[1320, 1206]}
            small={false}
          />
        )}
      </div>
      <div className="layer picture" data-layer="apps">
        {wanted && (
          <img
            src="/landing/mac.webp"
            alt="Storyteller on a Mac: a page of a book with one sentence lit, and the player next to it"
            width={1800}
            height={1058}
          />
        )}
      </div>
    </>
  )
}
