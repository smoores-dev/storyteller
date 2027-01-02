import { NextRequest } from "next/server"

import { getOAuthOrigin, nextAuth } from "@/auth/auth" // Referring to the auth.ts we just created

async function withOAuthOrigin(request: NextRequest) {
  const { href, origin } = request.nextUrl
  const oauthOrigin = await getOAuthOrigin(request.headers)

  return new NextRequest(href.replace(origin, oauthOrigin), request)
}

export async function GET(request: NextRequest) {
  return nextAuth.handlers.GET(await withOAuthOrigin(request))
}

export async function POST(request: NextRequest) {
  return nextAuth.handlers.POST(await withOAuthOrigin(request))
}
