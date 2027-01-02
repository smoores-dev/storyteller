import { NextRequest } from "next/server"
import QRCode from "qrcode"
import { afterEach, beforeEach, expect, it, vi } from "vitest"

import { setupTestDb, type TestDbContext } from "@/__tests__/harness/testDb"
import { GET } from "@/app/api/v2/device/qr/[deviceCode]/route"
import { POST } from "@/app/api/v2/device/start/route"

const headers = {
  "x-forwarded-host": "books.example.com",
  "x-forwarded-proto": "https",
}

let ctx!: TestDbContext

beforeEach(() => {
  ctx = setupTestDb()
})

afterEach(() => {
  vi.restoreAllMocks()
  ctx[Symbol.dispose]()
})

it.each([
  ["the address the browser used", "", "https://books.example.com"],
  ["the Web URL", "https://library.example.com", "https://library.example.com"],
])("links a device to %s", async (_, webUrl, origin) => {
  await ctx.db
    .updateTable("settings")
    .set({ value: JSON.stringify(webUrl) })
    .where("name", "=", "webUrl")
    .execute()
  const draw = vi.spyOn(QRCode, "toString")

  const response = await POST(
    new NextRequest("http://0.0.0.0:8001/api/v2/device/start", {
      method: "POST",
      headers,
    }),
  )
  const pairing = (await response.json()) as {
    device_code: string
    verification_uri: string
    verification_uri_complete: string
    qr_svg_url: string
  }
  await GET(
    new NextRequest(
      `http://0.0.0.0:8001/api/v2/device/qr/${pairing.device_code}`,
      { headers },
    ),
    { params: Promise.resolve({ deviceCode: pairing.device_code }) },
  )

  expect(pairing.verification_uri).toBe(`${origin}/device`)
  expect(new URL(pairing.qr_svg_url).origin).toBe(origin)
  expect(new URL(pairing.verification_uri_complete).origin).toBe(origin)
  expect(draw).toHaveBeenCalledWith(
    pairing.verification_uri_complete,
    expect.anything(),
  )
})
