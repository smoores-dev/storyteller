import { NextResponse } from "next/server"

import {
  EmissionServerError,
  fetchEmissionCapabilities,
} from "@storyteller/ghost-story/emission-client"

import { withHasPermission } from "@/auth/auth"

export const dynamic = "force-dynamic"

const TIMEOUT = 10_000

/**
 * @summary Check that a ghost-story server answers and report what it runs on
 */
export const POST = withHasPermission("settingsUpdate")(async (request) => {
  const { url, apiKey } = (await request.json()) as {
    url: string
    apiKey?: string | null
  }

  if (
    !URL.canParse(url) ||
    !["http:", "https:"].includes(new URL(url).protocol)
  ) {
    return NextResponse.json(
      { error: "The server URL must start with http:// or https://" },
      { status: 400 },
    )
  }

  try {
    const capabilities = await fetchEmissionCapabilities(
      { url, apiKey, timeout: TIMEOUT },
      AbortSignal.timeout(TIMEOUT),
    )
    return NextResponse.json(capabilities)
  } catch (error) {
    const message = !(error instanceof EmissionServerError)
      ? "The server does not run a compatible version of ghost-story"
      : error.status === null
        ? "Could not reach the server"
        : error.status === 401
          ? "The server rejected the API key"
          : `The server answered with status ${error.status}`

    return NextResponse.json({ error: message }, { status: 502 })
  }
})
