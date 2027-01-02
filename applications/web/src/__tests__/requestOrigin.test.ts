import { describe, expect, it } from "vitest"

import { requestOrigin } from "@/requestOrigin"

describe("requestOrigin", () => {
  it.each([
    [
      "the address a proxy passes on",
      {
        host: "storyteller:8001",
        "x-forwarded-host": "books.example.com",
        "x-forwarded-proto": "https",
      },
      "https://books.example.com",
    ],
    [
      "the first proxy when there are several",
      {
        "x-forwarded-host": "books.example.com, inner.local",
        "x-forwarded-proto": "https,http",
      },
      "https://books.example.com",
    ],
    [
      "the host and port without a proxy",
      { host: "192.168.1.20:8001" },
      "http://192.168.1.20:8001",
    ],
  ])("is %s", (_, headers, origin) => {
    expect(requestOrigin(new Headers(headers))).toBe(origin)
  })
})
