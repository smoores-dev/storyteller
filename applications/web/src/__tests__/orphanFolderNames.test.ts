import { randomUUID } from "node:crypto"
import { mkdir, rm, stat, utimes, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { afterAll, describe, expect, it, vi } from "vitest"

import { setupTestDb } from "@/__tests__/harness/testDb"
import { ASSETS_DIR } from "@/directories"
import { deleteOrphanFolders } from "@/maintenance"

const { root, previousAssetsDir } = await vi.hoisted(async () => {
  const fs = await import("node:fs/promises")
  const os = await import("node:os")
  const path = await import("node:path")
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "storyteller-orphans-"))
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

const TWO_HOURS_AGO = new Date(Date.now() - 2 * 60 * 60 * 1000)

async function makeOldLayoutFolder(path: string) {
  const subfolder = join(path, "transcoded audio")
  const file = join(subfolder, "00001.bin")
  await mkdir(subfolder, { recursive: true })
  await writeFile(file, Buffer.alloc(10))
  for (const entry of [file, subfolder, path]) {
    await utimes(entry, TWO_HOURS_AGO, TWO_HOURS_AGO)
  }

  return path
}

async function exists(path: string) {
  return await stat(path).then(
    () => true,
    () => false,
  )
}

describe("deleteOrphanFolders", () => {
  it("does not delete the library folder itself", async () => {
    using _db = setupTestDb()
    const layout = await makeOldLayoutFolder(ASSETS_DIR)

    const deleted = await deleteOrphanFolders(["", "."])

    expect(deleted).toBe(0)
    expect(await exists(layout)).toBe(true)
    await rm(join(ASSETS_DIR, "transcoded audio"), { recursive: true })
  })

  it.each(["x/../../outside", "Moby Dick/../../outside", "x/..\\..\\outside"])(
    "ignores %j",
    async (name) => {
      using _db = setupTestDb()
      const outside = await makeOldLayoutFolder(join(root, "outside"))

      const deleted = await deleteOrphanFolders([name])

      expect(deleted).toBe(0)
      expect(await exists(outside)).toBe(true)
    },
  )

  it("still deletes an orphan named plainly", async () => {
    using _db = setupTestDb()
    const name = `orphan ${randomUUID()}`
    const orphan = await makeOldLayoutFolder(join(ASSETS_DIR, name))

    const deleted = await deleteOrphanFolders([name])

    expect(deleted).toBe(1)
    expect(await exists(orphan)).toBe(false)
  })
})
