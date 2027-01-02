export function isWebUrl(value: string) {
  return /^https?:\/\//i.test(value) && URL.canParse(value)
}
