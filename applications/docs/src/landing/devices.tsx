import clsx from "clsx"
import React, { type ReactNode } from "react"

import { Icon } from "./Icon"
import { bookFile } from "./demo/books"
import type { Demo, DemoState } from "./demo/demo"
import { clock } from "./demo/math"
import type { PartId } from "./demo/scenes"

import "./devices.css"

interface DeviceProps {
  demo: Demo | null
  state: DemoState
}

const timeLeft = ({ length, seconds }: DemoState) =>
  `${Math.max(1, Math.round((length - seconds) / 60))} min left`

const Text = ({ className }: { className?: string }) => (
  <div className={clsx("view", className)}>
    <div className="flow" />
  </div>
)

const Page = () => (
  <div className="leaf">
    <Text />
  </div>
)

const Chapter = ({ state }: { state: DemoState }) => (
  <p>
    <b lang={state.book.lang} dir="auto">
      {state.book.chapter}
    </b>
    <span>{timeLeft(state)}</span>
  </p>
)

const Folio = ({ state, page }: { state: DemoState; page: string }) => (
  <p className="folio">
    <span lang={state.book.lang} dir="auto">
      {state.book.chapter}
    </span>
    <span>{page}</span>
  </p>
)

function PlayButton({
  demo,
  state,
  part,
  children,
}: DeviceProps & {
  part: PartId
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      className="play"
      aria-label={state.playing ? "Pause" : "Play"}
      onClick={() => demo?.togglePlay(part)}
    >
      {children}
      <Icon name={state.playing ? "pause" : "play"} />
    </button>
  )
}

function SkipButton({
  demo,
  part,
  back = false,
}: {
  demo: Demo | null
  part: PartId
  back?: boolean
}) {
  return (
    <button
      type="button"
      className="key"
      aria-label={back ? "Back 15 seconds" : "Forward 15 seconds"}
      onClick={() => demo?.skip(back ? -15 : 15, part)}
    >
      <Icon name={back ? "back15" : "forward15"} />
    </button>
  )
}

const SeekBar = ({ demo, state, part }: DeviceProps & { part: PartId }) => (
  <label className="seek">
    <i />
    <input
      type="range"
      aria-label="Place in the chapter"
      min={0}
      max={state.length}
      step={1}
      value={state.seconds}
      onChange={({ target }) => demo?.seek(Number(target.value), part)}
    />
  </label>
)

export function OpenPage({ demo, state }: DeviceProps) {
  const { book, mode } = state

  return (
    <div className="layer" data-layer="open" data-mode={mode}>
      <Page />
      <p className="cover-caption">
        <b lang={book.lang} dir="auto">
          {book.title}
        </b>
        <span>Read by {book.narrator}</span>
      </p>
      <div className="controls">
        {mode === "read" ? (
          <>
            <button
              type="button"
              className="key"
              aria-label={book.rightToLeft ? "Forward" : "Back"}
              onClick={() => demo?.step(-1)}
            >
              <Icon name="left" />
            </button>
            <button
              type="button"
              className="key"
              aria-label={book.rightToLeft ? "Back" : "Forward"}
              onClick={() => demo?.step(1)}
            >
              <Icon name="right" />
            </button>
          </>
        ) : (
          <PlayButton demo={demo} state={state} part="open" />
        )}
        <SeekBar demo={demo} state={state} part="open" />
        <span className="time-left">{timeLeft(state)}</span>
        <button
          type="button"
          className="key"
          aria-label="Text size"
          onClick={() => demo?.changeTextSize()}
        >
          <Icon name="textSize" />
        </button>
      </div>
    </div>
  )
}

export function Phone({ demo, state }: DeviceProps) {
  const { book, way, seconds, length, phonePage } = state

  return (
    <div className="layer" data-layer="phone" data-mode={way}>
      <Page />
      <Folio state={state} page={phonePage} />
      <div className="mini-player">
        <i className="progress" />
        <i className="cover-spot" />
        <Chapter state={state} />
        <PlayButton demo={demo} state={state} part="phone" />
      </div>
      <div className="full-player">
        <p>
          <b lang={book.lang} dir="auto">
            {book.chapter}
          </b>
          <span>Read by {book.narrator}</span>
        </p>
        <SeekBar demo={demo} state={state} part="phone" />
        <p className="times">
          <span>{clock(seconds)}</span>
          <span>-{clock(length - seconds)}</span>
        </p>
        <div className="keys">
          <SkipButton demo={demo} part="phone" back />
          <PlayButton demo={demo} state={state} part="phone" />
          <SkipButton demo={demo} part="phone" />
        </div>
      </div>
      <img
        className="cover-art"
        src={bookFile(book, "audiobook.webp")}
        alt=""
        width={640}
        height={640}
      />
    </div>
  )
}

export function EReader({ demo, state }: DeviceProps) {
  const { book, ereaderPage } = state

  return (
    <div className="layer" data-layer="ereader">
      <Page />
      <Folio state={state} page={ereaderPage} />
      <button
        type="button"
        className="page-half"
        aria-label={book.rightToLeft ? "Page forward" : "Page back"}
        onClick={() => demo?.turnEreader(-1)}
      />
      <button
        type="button"
        className="page-half"
        aria-label={book.rightToLeft ? "Page back" : "Page forward"}
        onClick={() => demo?.turnEreader(1)}
      />
    </div>
  )
}

export function Watch({ demo, state }: DeviceProps) {
  return (
    <div className="layer" data-layer="watch" data-mode="both">
      <Text />
      <PlayButton demo={demo} state={state} part="watch">
        <svg className="arc" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx={32} cy={32} r={29} />
          <circle className="done" cx={32} cy={32} r={29} pathLength={1} />
        </svg>
      </PlayButton>
    </div>
  )
}

export function Television({ demo, state }: DeviceProps) {
  return (
    <div className="layer" data-layer="tv" data-mode="both">
      <img
        className="glow"
        src={bookFile(state.book, "glow.webp")}
        alt=""
        width={320}
        height={180}
      />
      <Text />
      <div className="tv-bar">
        <i className="progress" />
        <span>{timeLeft(state)}</span>
        <PlayButton demo={demo} state={state} part="tv" />
      </div>
    </div>
  )
}

export function Browser({ demo, state }: DeviceProps) {
  return (
    <div className="layer" data-layer="browser" data-mode="both">
      <div className="address-bar" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>192.168.1.20:8001</span>
      </div>
      <Page />
      <div className="mini-player">
        <i className="progress" />
        <img
          src={bookFile(state.book, "audiobook.webp")}
          alt=""
          width={640}
          height={640}
        />
        <Chapter state={state} />
        <SkipButton demo={demo} part="browser" back />
        <PlayButton demo={demo} state={state} part="browser" />
        <SkipButton demo={demo} part="browser" />
      </div>
    </div>
  )
}
