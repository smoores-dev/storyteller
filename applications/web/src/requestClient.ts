export function requestClient(headers: Pick<Headers, "get">) {
  return {
    forwardedFor: headers.get("x-forwarded-for") ?? undefined,
    realIp: headers.get("x-real-ip") ?? undefined,
    userAgent: headers.get("user-agent") ?? undefined,
  }
}

export type RequestClient = ReturnType<typeof requestClient>
