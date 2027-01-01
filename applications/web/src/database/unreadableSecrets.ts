import { type UnreadableSecret } from "@/announcement-builtins"
import { Providers } from "@/auth/providers"
import { decryptSecret } from "@/secrets"

import { db } from "./connection"
import { getConfigLockedKeys } from "./settings"
import {
  type AuthProvider,
  ENCRYPTED_SETTING_KEYS,
  isEncryptedSettingKey,
} from "./settingsTypes"

async function isUnreadable(value: unknown, name: string) {
  return (
    typeof value === "string" && (await decryptSecret(value, name)) === null
  )
}

function providerName(provider: AuthProvider) {
  if (provider.kind === "custom") {
    return provider.name
  }

  const factory = Providers[provider.id] as
    | ((options: unknown) => { name: string })
    | undefined
  return factory?.({}).name ?? provider.id
}

export async function getUnreadableSecrets(): Promise<UnreadableSecret[]> {
  const [lockedKeys, rows] = await Promise.all([
    getConfigLockedKeys(),
    db
      .selectFrom("settings")
      .select(["name", "value"])
      .where("name", "in", [...ENCRYPTED_SETTING_KEYS, "authProviders"])
      .orderBy("name")
      .execute(),
  ])

  const unreadable: UnreadableSecret[] = []

  for (const { name, value } of rows) {
    if (lockedKeys.has(name)) {
      continue
    }

    const stored: unknown =
      typeof value === "string" ? JSON.parse(value) : value

    if (isEncryptedSettingKey(name) && (await isUnreadable(stored, name))) {
      unreadable.push({ setting: name })
    }

    if (name === "authProviders" && Array.isArray(stored)) {
      for (const provider of stored as AuthProvider[]) {
        const label = providerName(provider)

        if (await isUnreadable(provider.clientSecret, label)) {
          unreadable.push({ setting: name, provider: label })
        }
      }
    }
  }

  return unreadable
}
