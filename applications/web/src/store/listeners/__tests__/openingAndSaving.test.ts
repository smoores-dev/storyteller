import assert from "node:assert"

import { afterEach, beforeEach, describe, it, vi } from "vitest"

import { readerPlayer } from "@/services/AudioPlayerService"
import {
  destroyAudioPlayerBridge,
  initializeAudioPlayerBridge,
} from "@/services/audioPlayerBridge"
import { closeMiniPlayer, syncPosition } from "@/store/actions"
import { api } from "@/store/api"
import { getPublication } from "@/store/readerRegistry"
import { selectPreference } from "@/store/slices/preferencesSlice"
import {
  type ReadingMode,
  readingSessionSlice,
  selectReaderError,
} from "@/store/slices/readingSessionSlice"
import { makeStore } from "@/store/store"

const ORIGIN = "http://localhost"
const LATENCY = 30

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms)
  })

class FakeAudio extends EventTarget {
  src = ""
  currentTime = 0
  duration = 10_000
  paused = true
  playbackRate = 1
  volume = 1
  error = null
  private timer: ReturnType<typeof setInterval> | undefined

  load() {
    this.pause()
  }
  pause() {
    clearInterval(this.timer)
    this.paused = true
  }
  play() {
    this.paused = false
    this.timer = setInterval(() => {
      this.currentTime += 0.1
      this.dispatchEvent(new Event("timeupdate"))
    }, 100)
    return Promise.resolve()
  }
}

type Answer = Response | null

const XHTML = "application/xhtml+xml"

function audiobookFile(path: string): Answer {
  return path === "manifest.json"
    ? Response.json({
        metadata: { title: "Audiobook" },
        links: [{ rel: "self", href: "manifest.json" }],
        readingOrder: [{ href: "1.mp3", type: "audio/mpeg", duration: 10_000 }],
      })
    : null
}

function textFile(path: string): Answer {
  const files: Record<string, object> = {
    "manifest.json": {
      metadata: { title: "Text" },
      links: [
        { rel: "self", href: "manifest.json" },
        {
          href: "positions.json",
          type: "application/vnd.readium.position-list+json",
        },
      ],
      readingOrder: [
        {
          href: "part.xhtml",
          type: XHTML,
          alternate: [
            {
              href: "guide.json",
              type: "application/guided-navigation+json",
            },
          ],
        },
      ],
      toc: [
        { href: "part.xhtml#one", title: "One" },
        { href: "part.xhtml#two", title: "Two" },
      ],
    },
    "positions.json": {
      total: 1,
      positions: [
        {
          href: "part.xhtml",
          type: XHTML,
          locations: { position: 1, progression: 0, totalProgression: 0 },
        },
      ],
    },
    "guide.json": {
      guided: [
        {
          role: ["chapter"],
          textref: "part.xhtml",
          children: [
            { textref: "part.xhtml#s0", audioref: "1.mp3#t=0,5" },
            { textref: "part.xhtml#s1", audioref: "1.mp3#t=5,10" },
          ],
        },
      ],
    },
  }
  return files[path] ? Response.json(files[path]) : null
}

const audioPlace = (seconds: number) => ({
  locator: {
    href: "1.mp3",
    type: "audio/mpeg",
    locations: { fragments: [`t=${seconds}`] },
  },
  timestamp: 1_000,
})

function makeBook(uuid: string, mode: ReadingMode) {
  const file = { updatedAt: "2026-01-01", status: "ALIGNED" }
  return {
    uuid,
    title: uuid,
    authors: [],
    updatedAt: "2026-01-01",
    audiobook: mode === "audiobook" ? file : null,
    ebook: mode === "epub" ? file : null,
    readaloud: mode === "readaloud" ? file : null,
  } as never
}

function setup() {
  const places = new Map<string, object>()
  const saves: string[] = []
  const failingRequests = new Set<number>()
  let positionRequests = 0

  const answer = async (request: Request): Promise<Answer> => {
    const { pathname } = new URL(request.url)
    const [, uuid = "", rest = ""] =
      /\/api\/v2\/books\/([^/]+)\/(.*)$/.exec(pathname) ?? []
    await sleep(LATENCY)

    if (rest === "positions" && request.method === "POST") {
      const place = (await request.json()) as ReturnType<typeof audioPlace>
      places.set(uuid, place)
      saves.push(`${uuid} ${place.locator.locations.fragments[0]}`)
      return new Response(null, { status: 204 })
    }

    if (rest === "positions") {
      positionRequests += 1
      if (failingRequests.has(positionRequests)) {
        return new Response(null, { status: 502 })
      }

      const place = places.get(uuid)
      return place ? Response.json(place) : null
    }

    const [folder, path = ""] = rest.split("/")
    return folder === "listen" ? audiobookFile(path) : textFile(path)
  }

  const storage = new Map<string, string>()
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  })
  const NativeRequest = globalThis.Request
  const toRequest = (input: RequestInfo | URL, init?: RequestInit) =>
    input instanceof NativeRequest
      ? input
      : new NativeRequest(new URL(input, ORIGIN), init)
  vi.stubGlobal(
    "Request",
    class extends NativeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(toRequest(input, init))
      }
    },
  )
  const fakeFetch = async (input: RequestInfo | URL, init?: RequestInit) =>
    (await answer(toRequest(input, init))) ??
    new Response(null, { status: 404 })
  vi.stubGlobal("fetch", fakeFetch)
  vi.stubGlobal(
    "window",
    Object.assign(new EventTarget(), {
      location: { href: `${ORIGIN}/books`, origin: ORIGIN },
      fetch: fakeFetch,
    }),
  )

  const audio = new FakeAudio()
  readerPlayer().initialize(audio as unknown as HTMLAudioElement)
  const store = makeStore()
  initializeAudioPlayerBridge(store)

  return {
    store,
    audio,
    places,
    saves,
    failingRequests,
    open: (uuid: string, mode: ReadingMode) =>
      store.dispatch(
        readingSessionSlice.actions.startBook({
          book: makeBook(uuid, mode),
          requestedMode: mode,
        }),
      ),
    listeningTo: () =>
      selectPreference(store.getState(), "currentlyListeningBookId"),
  }
}

let app!: ReturnType<typeof setup>

beforeEach(() => {
  vi.spyOn(console, "error").mockReturnValue(undefined)
  app = setup()
})

afterEach(() => {
  readerPlayer().pause()
  destroyAudioPlayerBridge()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("opening a book", () => {
  it("leaves its place alone while another book is still playing", async () => {
    app.places.set("b", audioPlace(1234))
    app.open("a", "audiobook")
    await sleep(LATENCY * 6)
    await readerPlayer().play()
    await sleep(300)

    app.open("b", "audiobook")
    await sleep(LATENCY * 8)

    assert.equal(app.audio.currentTime, 1234)
    assert.deepEqual(
      app.saves.filter((save) => save.startsWith("b")),
      [],
    )
  })

  it("opens the last book that was asked for", async () => {
    app.places.set("b", audioPlace(1234))
    app.open("a", "readaloud")
    await sleep(LATENCY * 1.5)
    app.open("b", "audiobook")
    await sleep(LATENCY * 20)

    assert.match(getPublication()?.baseURL ?? "", /\/books\/b\/listen\//)
    assert.match(app.audio.src, /\/books\/b\/listen\/1\.mp3$/)
    assert.equal(app.audio.currentTime, 1234)
  })

  it("keeps the place it knows when the server stops answering", async () => {
    app.places.set("a", audioPlace(700))
    await app.store.dispatch(
      api.endpoints.getPosition.initiate({ uuid: "a" as never }),
    )
    app.failingRequests.add(2)
    app.open("a", "audiobook")
    await sleep(LATENCY * 6)

    assert.equal(app.audio.currentTime, 700)
  })

  it("survives a text file that cannot be loaded", async () => {
    app.open("a", "readaloud")
    await sleep(LATENCY * 12)

    assert.equal(selectReaderError(app.store.getState()), null)
    assert.equal(readerPlayer().getQueue().length, 1)
  })
})

describe("saving the place", () => {
  it("does not bring back a player that was closed", async () => {
    app.open("a", "audiobook")
    await sleep(LATENCY * 6)
    await readerPlayer().play()
    await sleep(400)
    app.store.dispatch(closeMiniPlayer())
    await sleep(2_500)

    assert.equal(app.listeningTo(), null)
    assert.ok(app.saves.length > 0)
  })

  it("does not take reading for listening", async () => {
    app.open("a", "epub")
    await sleep(LATENCY * 6)
    app.store.dispatch(
      syncPosition({
        bookUuid: "a" as never,
        locator: {
          href: "part.xhtml",
          type: XHTML,
          locations: { fragments: ["s1"], progression: 0.5 },
        } as never,
        timestamp: Date.now(),
      }),
    )
    await sleep(2_500)

    assert.deepEqual(app.saves, ["a s1"])
    assert.equal(app.listeningTo(), null)
  })
})
