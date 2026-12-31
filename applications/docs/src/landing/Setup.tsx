import clsx from "clsx"
import React, {
  type CSSProperties,
  Fragment,
  useEffect,
  useRef,
  useState,
} from "react"

import { Icon } from "./Icon"
import type { Demo } from "./demo/demo"
import { DocLink } from "./links"

import "./Setup.css"

interface Kind {
  name: string
  brand?: string
  tag: string
  hint?: string
  extra: string[]
}

const NVIDIA = [
  "    # needs the NVIDIA Container Toolkit",
  "    runtime: nvidia",
  "    deploy:",
  "      resources:",
  "        reservations:",
  "          devices:",
  "            - driver: nvidia",
  "              count: all",
  "              capabilities: [gpu]",
]

const VULKAN = [
  "    devices:",
  "      - /dev/dri:/dev/dri",
  "      # AMD also needs /dev/kfd:/dev/kfd",
  "    group_add:",
  "      - render",
  "      - video",
]

const KINDS: [Kind, ...Kind[]] = [
  { name: "CPU", tag: "latest", extra: [] },
  {
    name: "CUDA 13",
    brand: "NVIDIA",
    tag: "latest-cuda-13",
    hint: "for CUDA 13.1 and newer, nvidia-smi shows yours",
    extra: NVIDIA,
  },
  {
    name: "CUDA 12",
    brand: "NVIDIA",
    tag: "latest-cuda-12",
    hint: "for CUDA 12 and 13.0, and for GTX 10 cards and older",
    extra: NVIDIA,
  },
  {
    name: "Vulkan",
    brand: "AMD, Intel",
    tag: "latest-vulkan",
    extra: VULKAN,
  },
]

const composeLines = ({ tag, hint, extra }: Kind) => [
  { text: "services:" },
  { text: "  web:" },
  ...(hint ? [{ text: `    # ${hint}`, special: true }] : []),
  {
    text: `    image: registry.gitlab.com/storyteller-platform/storyteller:${tag}`,
    special: extra.length > 0,
  },
  { text: "    ports:" },
  { text: '      - "8001:8001"' },
  { text: "    volumes:" },
  { text: "      - ./data:/data" },
  { text: "    restart: unless-stopped" },
  ...extra.map((text) => ({ text, special: true })),
]

function ComposeLine({ text, special }: { text: string; special?: boolean }) {
  const [, start, key, rest] = /^(\s*(?:- )?)([\w-]+:(?= |$))?(.*)$/.exec(
    text,
  ) as RegExpExecArray
  const pieces = rest.split(/([^=/]*[=/])/).filter(Boolean)
  const indent = { "--indent": text.search(/\S/) } as CSSProperties

  return (
    <span className={clsx("compose-line", special && "special")} style={indent}>
      {start}
      <span className="yaml-key">{key}</span>
      <span className={rest.startsWith("#") ? "yaml-note" : undefined}>
        {pieces.map((piece, i) => (
          <Fragment key={i}>
            {i > 0 && <wbr />}
            {piece}
          </Fragment>
        ))}
      </span>
      {"\n"}
    </span>
  )
}

export const DockerHint = ({ className }: { className?: string }) => (
  <p className={clsx("docker-hint", className)}>
    Not sure what to do with this? Read our{" "}
    <DocLink page="tut-docker">Docker guide</DocLink>!
  </p>
)

export function Setup({ demo }: { demo: Demo | null }) {
  const [kind, setKind] = useState(KINDS[0])
  const [copyLabel, setCopyLabel] = useState("Copy")
  const code = useRef<HTMLElement>(null)
  const lines = composeLines(kind)

  useEffect(() => {
    demo?.resizeSetup()
  }, [demo, kind])

  const copy = async () => {
    const text = lines.map((line) => `${line.text}\n`).join("")
    try {
      await navigator.clipboard.writeText(text)
      setCopyLabel("Copied")
    } catch {
      if (code.current) {
        getSelection()?.selectAllChildren(code.current)
      }

      setCopyLabel("Selected")
    }

    setTimeout(() => setCopyLabel("Copy"), 1600)
  }

  return (
    <div className="layer compose" data-layer="setup">
      <div className="compose-bar">
        <div className="kinds" role="group" aria-label="What to run it on">
          {KINDS.map((choice) => (
            <button
              key={choice.name}
              type="button"
              aria-pressed={choice === kind}
              onClick={() => setKind(choice)}
            >
              {choice.name}
              {choice.brand && <small>{choice.brand}</small>}
            </button>
          ))}
        </div>
        <button type="button" className="copy" onClick={() => void copy()}>
          <Icon name="copy" />
          <span>{copyLabel}</span>
        </button>
      </div>
      <pre
        key={kind.name}
        tabIndex={0}
        aria-label={`compose.yaml for ${kind.name}`}
      >
        <code ref={code}>
          {lines.map((line) => (
            <ComposeLine key={line.text} {...line} />
          ))}
        </code>
      </pre>
      <DockerHint />
    </div>
  )
}
