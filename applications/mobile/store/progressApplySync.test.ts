import { beforeEach, expect, test, vi } from "vitest"

import { type ProgressionDocument } from "@storyteller/web/src/schemas/v3/progress"

import { type BookWithRelations } from "@/database/books"
import { serverProgressApplied } from "@/store/actions"
import { type UUID } from "@/uuid"

const mocks = vi.hoisted(() => ({
  applyBookPosition: vi.fn(),
  getProgression: vi.fn(),
  getOverlayClipsForBook: vi.fn(),
}))

vi.mock("@/database/books", () => ({
  getOverlayClipsForBook: mocks.getOverlayClipsForBook,
}))

vi.mock("@/database/progressions", () => ({
  getProgression: mocks.getProgression,
}))

vi.mock("@/database/positions", () => ({
  applyBookPosition: mocks.applyBookPosition,
}))

const { applyProgressDocument } = await import("./progressApplySync")

const bookUuid = "11111111-1111-4111-8111-111111111111" as UUID
const book = {
  uuid: bookUuid,
  ebook: {
    manifest: {
      "@context": "https://readium.org/webpub-manifest/context.jsonld",
      metadata: { title: "Test", duration: 0 },
      links: [],
      readingOrder: [
        { href: "OPS/chapter.xhtml", type: "application/xhtml+xml" },
      ],
    },
  },
} as unknown as BookWithRelations
const document: ProgressionDocument = {
  modified: "2026-12-28T00:00:00.000Z",
  device: {
    id: "urn:uuid:44444444-4444-4444-8444-444444444444",
    name: "Test",
  },
  progression: 0.5,
  references: ["OPS/chapter.xhtml#char=12"],
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.applyBookPosition.mockResolvedValue({ version: 2 })
  mocks.getProgression.mockResolvedValue(undefined)
})

test("dispatches the dedicated apply action after a confirmed write", async () => {
  const dispatch = vi.fn()
  await expect(
    applyProgressDocument(dispatch as never, book, "ebook", document, 1),
  ).resolves.toBe("applied")

  expect(mocks.applyBookPosition).toHaveBeenCalledWith({
    bookUuid,
    format: "ebook",
    locator: expect.objectContaining({
      locations: expect.objectContaining({ charOffset: 12 }),
    }),
    modified: document.modified,
    expectedVersion: 1,
    updatePosition: true,
  })
  expect(dispatch).toHaveBeenCalledWith(
    expect.objectContaining({
      type: serverProgressApplied.type,
      payload: expect.objectContaining({
        bookUuid,
        format: "ebook",
        timestamp: Date.parse(document.modified),
      }),
    }),
  )
})

test("distinguishes a document that is not newer from a version race", async () => {
  mocks.applyBookPosition.mockResolvedValue(undefined)
  mocks.getProgression.mockResolvedValue({ version: 1 })
  const dispatch = vi.fn()

  await expect(
    applyProgressDocument(dispatch as never, book, "ebook", document, 1),
  ).resolves.toBe("not-newer")
  expect(dispatch).not.toHaveBeenCalled()
})

test("does not dispatch when the local version changed during the fetch", async () => {
  mocks.applyBookPosition.mockResolvedValue(undefined)
  const dispatch = vi.fn()

  await expect(
    applyProgressDocument(dispatch as never, book, "ebook", document, 1),
  ).resolves.toBe("stale")
  expect(dispatch).not.toHaveBeenCalled()
})
