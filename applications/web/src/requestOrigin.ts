function firstValue(header: string | null) {
  return header?.split(",", 1)[0]?.trim()
}

export function requestOrigin(headers: Pick<Headers, "get">) {
  // next will fill in  x-forwarded-proto or x-forwarded-host itself
  // if missing, based on the host header and the encryption of the
  // current connection, so it's safe to rely on x-forwarded-proto here
  // NOTE: revisit when switching off next
  const protocol = firstValue(headers.get("x-forwarded-proto")) ?? "http"
  const host =
    firstValue(headers.get("x-forwarded-host")) ??
    headers.get("host") ??
    "localhost"

  return `${protocol}://${host}`
}
