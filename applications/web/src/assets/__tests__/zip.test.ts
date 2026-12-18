import assert from "node:assert"
import { buffer } from "node:stream/consumers"

import { describe, it } from "vitest"

import { createZip, endZip } from "@/assets/zip"

describe("endZip", () => {
  it("announces the size it sends when the file listing passes 64 KiB", async () => {
    const zipfile = createZip({ name: "manifest.json", data: "{}" })
    for (let i = 0; i < 1000; i++) {
      zipfile.addBuffer(Buffer.from("x"), `${"name".repeat(20)}-${i}`, {
        compress: false,
      })
    }

    const { stream, size } = await endZip(zipfile)

    assert.equal((await buffer(stream)).length, size)
  })
})
