import { getRequestConfig } from "next-intl/server"
import { cookies } from "next/headers"

import { LOCALE_COOKIE_NAME } from "./constants"
import { loadMessages, resolveLocale } from "./messages"

export default getRequestConfig(async () => {
  const store = await cookies()
  const locale = resolveLocale(store.get(LOCALE_COOKIE_NAME)?.value)

  return { locale, messages: await loadMessages(locale) }
})
