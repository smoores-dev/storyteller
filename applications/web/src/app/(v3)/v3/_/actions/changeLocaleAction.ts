"use server"

import { type Locale } from "next-intl"
import { revalidatePath } from "next/cache"
import { cookies, headers } from "next/headers"

import { getCurrentUser } from "@/auth/auth"
import { setUserSetting } from "@/database/userSettings"
import { isDemoReadOnly } from "@/demoMode"
import { LOCALE_COOKIE_MAX_AGE, LOCALE_COOKIE_NAME } from "@/i18n/constants"

export async function changeLocaleAction(locale: Locale) {
  const store = await cookies()
  store.set(LOCALE_COOKIE_NAME, locale, { maxAge: LOCALE_COOKIE_MAX_AGE })

  const user = await getCurrentUser()
  if (user && !isDemoReadOnly(user)) {
    await setUserSetting(user.id, "locale", locale)
  }

  const reqHeaders = await headers()
  const isRewritten = reqHeaders.get("x-v3-rewritten") === "1"

  revalidatePath(isRewritten ? "/" : "/v3", "layout")
}
