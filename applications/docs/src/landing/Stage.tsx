import clsx from "clsx"
import React from "react"

import { Book3D } from "./Book3D"
import { Icon, type IconName } from "./Icon"
import { Pictures } from "./Pictures"
import { Setup } from "./Setup"
import type { Demo, DemoState } from "./demo/demo"
import type { Mode } from "./demo/scenes"
import { Browser, EReader, OpenPage, Phone, Television, Watch } from "./devices"
import { useScrolled } from "./usePage"

import "./Stage.css"
import "./demo/syncFigure.css"

const MODE_BUTTONS: { mode: Mode; name: string; icon: IconName }[] = [
  { mode: "read", name: "Read", icon: "book" },
  { mode: "listen", name: "Listen", icon: "headphones" },
  { mode: "both", name: "Immersive reading", icon: "immersive" },
]

export function Stage({
  demo,
  state,
}: {
  demo: Demo | null
  state: DemoState
}) {
  const scrolled = useScrolled()

  return (
    <div
      className="stage"
      role="region"
      aria-label="A book in Storyteller. It changes shape as you scroll."
    >
      <div className="haze" aria-hidden="true" />
      <i className="screen-ruler" />
      <div
        className={clsx(
          "demo",
          state.playing && "playing",
          state.loading && "loading",
          state.moving && "moving",
          state.changingBook && "changing",
        )}
      >
        <div className="behind-frame" aria-hidden="true">
          <div className="strap">
            <i />
            <i />
            <b />
          </div>
          <div className="stand">
            <i />
            <i />
          </div>
        </div>
        <div className="frame" aria-hidden="true">
          <i />
        </div>
        <div className="screen">
          <OpenPage demo={demo} state={state} />
          <Phone demo={demo} state={state} />
          <EReader demo={demo} state={state} />
          <Watch demo={demo} state={state} />
          <Television demo={demo} state={state} />
          <Browser demo={demo} state={state} />
          <Pictures book={state.book} wanted={scrolled} />
          <Setup demo={demo} />
        </div>
        <div className="before-frame">
          <div
            className="layer sync-figure"
            data-layer="sync"
            role="img"
            aria-label="Words from the book. Each sits above the sound of it being read and the letters Storyteller heard."
          />
          <span className="unit phone" aria-hidden="true">
            {scrolled && (
              <img
                src="/landing/iphone.webp"
                alt=""
                width={720}
                height={1561}
              />
            )}
          </span>
          <span className="unit watch" aria-hidden="true">
            {scrolled && (
              <img src="/landing/watch.webp" alt="" width={374} height={446} />
            )}
          </span>
          <div className="books" aria-hidden="true">
            <Book3D kind="ebook" />
            <Book3D kind="audiobook" />
          </div>
          <div className="flock" aria-hidden="true" />
          <div className="modes" role="group" aria-label="How to read it">
            {MODE_BUTTONS.map(({ mode, name, icon }) => (
              <button
                key={mode}
                type="button"
                aria-pressed={mode === state.mode}
                onClick={() => demo?.chooseMode(mode)}
              >
                <Icon name={icon} />
                {name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
