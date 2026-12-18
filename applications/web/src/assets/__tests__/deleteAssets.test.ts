import { randomUUID } from "node:crypto"
import { mkdir, rm, stat } from "node:fs/promises"
import { dirname, join } from "node:path"

import { afterAll, describe, expect, it, vi } from "vitest"

import { deleteAssets } from "@/assets/fs"
import { type BookWithRelations } from "@/database/books"
import { ASSETS_DIR } from "@/directories"

const { root, previousAssetsDir } = await vi.hoisted(async () => {
  const fs = await import("node:fs/promises")
  const os = await import("node:os")
  const path = await import("node:path")
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "storyteller-delete-"))
  const previousAssetsDir = process.env["STORYTELLER_ASSETS_DIR"]
  process.env["STORYTELLER_ASSETS_DIR"] = path.join(root, "assets")
  return { root, previousAssetsDir }
})

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
  if (previousAssetsDir === undefined) {
    delete process.env["STORYTELLER_ASSETS_DIR"]
  } else {
    process.env["STORYTELLER_ASSETS_DIR"] = previousAssetsDir
  }
})

function book(title: string, assetDir: string) {
  return {
    uuid: randomUUID(),
    title,
    assetDir,
    ebook: null,
    audiobook: null,
    readaloud: null,
  } as unknown as BookWithRelations
}

async function exists(path: string) {
  return await stat(path).then(
    () => true,
    () => false,
  )
}

async function makeFolder(path: string) {
  await mkdir(join(path, "text"), { recursive: true })
  return path
}

describe("deleteAssets", () => {
  it("deletes the book's own folder", async () => {
    const folder = await makeFolder(join(ASSETS_DIR, "Moby Dick"))

    await deleteAssets(book("Moby Dick", "Moby Dick"))

    expect(await exists(folder)).toBe(false)
  })

  it.each([".", "..", "../outside", ""])(
    "keeps the library when the folder name is %j",
    async (assetDir) => {
      const otherBook = await makeFolder(join(ASSETS_DIR, randomUUID()))
      const outside = await makeFolder(join(dirname(ASSETS_DIR), "outside"))

      await deleteAssets(book("...", assetDir))

      expect(await exists(otherBook)).toBe(true)
      expect(await exists(outside)).toBe(true)
      expect(await exists(ASSETS_DIR)).toBe(true)
    },
  )

  it("keeps the library when the audiobook path is the library itself", async () => {
    const otherBook = await makeFolder(join(ASSETS_DIR, randomUUID()))

    await deleteAssets({
      ...book("Moby Dick", "Moby Dick"),
      audiobook: { filepath: ASSETS_DIR },
    } as unknown as BookWithRelations)

    expect(await exists(otherBook)).toBe(true)
    expect(await exists(ASSETS_DIR)).toBe(true)
  })
})
