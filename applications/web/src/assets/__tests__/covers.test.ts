import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { type EpubReader } from "@storyteller/epub"

import { extractAudioCoverFromReadaloudAudio } from "@/assets/covers"

const opened = vi.hoisted(() => [] as string[])

vi.mock("@storyteller/audiobooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@storyteller/audiobooks")>()),
  Audiobook: {
    from: (path: string) => {
      opened.push(path)
      return Promise.resolve({
        getCoverArt: () => Promise.resolve(null),
        [Symbol.dispose]: () => undefined,
      })
    },
  },
}))

let root!: string
let previousScratchDir: string | undefined

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "storyteller-covers-"))
  previousScratchDir = process.env["STORYTELLER_SCRATCH_DIR"]
  process.env["STORYTELLER_SCRATCH_DIR"] = join(root, "scratch")
})

afterAll(async () => {
  if (previousScratchDir === undefined) {
    delete process.env["STORYTELLER_SCRATCH_DIR"]
  } else {
    process.env["STORYTELLER_SCRATCH_DIR"] = previousScratchDir
  }

  await rm(root, { recursive: true, force: true })
})

function readaloudWithAudio(href: string) {
  return {
    getManifest: () =>
      Promise.resolve({
        audio: { id: "audio", href, mediaType: "audio/mpeg" },
      }),
    readItemContents: () =>
      Promise.resolve(new TextEncoder().encode("not audio")),
  } as unknown as EpubReader
}

describe("extractAudioCoverFromReadaloudAudio", () => {
  it.each([
    ["an absolute href", (target: string) => target],
    ["a relative href", (target: string) => `${"../".repeat(32)}${target}`],
  ])("writes %s to a fresh file in the scratch folder", async (_, toHref) => {
    const target = join(root, "storyteller.db")
    await writeFile(target, "database")

    const cover = await extractAudioCoverFromReadaloudAudio(
      readaloudWithAudio(toHref(target)),
    )

    const written = opened.at(-1) ?? ""
    expect(cover).toBeNull()
    expect(await readFile(target, "utf-8")).toBe("database")
    expect(dirname(written)).toBe(join(root, "scratch", "storyteller"))
    expect(basename(written)).toMatch(/^[0-9a-f-]{36}\.db$/)
    expect(await readdir(dirname(written))).toEqual([])
  })

  it("drops an extension that is not only letters and digits", async () => {
    await extractAudioCoverFromReadaloudAudio(
      readaloudWithAudio("audio/track.mp3%3Fx"),
    )

    expect(basename(opened.at(-1) ?? "")).toMatch(/^[0-9a-f-]{36}$/)
  })

  it("keeps the extension of a plain audio href", async () => {
    await extractAudioCoverFromReadaloudAudio(
      readaloudWithAudio("audio/Chapter%201.m4a"),
    )

    expect(basename(opened.at(-1) ?? "")).toMatch(/^[0-9a-f-]{36}\.m4a$/)
  })
})
