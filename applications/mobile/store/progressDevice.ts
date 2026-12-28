import * as Device from "expo-device"
import * as SecureStore from "expo-secure-store"
import { Platform } from "react-native"

import { type ProgressionDocument } from "@storyteller/web/src/schemas/v3/progress"

import { type UUID, randomUUID } from "@/uuid"

const DEVICE_ID_KEY = "progress-sync.device-id"

let deviceId: UUID | null = null
let needsPersist = false
let pending: Promise<ProgressionDocument["device"]> | null = null

function storedId(value: string): UUID {
  return (value.startsWith("urn:uuid:") ? value.slice(9) : value) as UUID
}

export async function getProgressDevice(): Promise<
  ProgressionDocument["device"]
> {
  if (pending) return pending

  const request = (async () => {
    if (!deviceId) {
      const stored = await SecureStore.getItemAsync(DEVICE_ID_KEY)
      deviceId = stored ? storedId(stored) : randomUUID()
      needsPersist = !stored
    }

    if (needsPersist) {
      await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId)
      needsPersist = false
    }

    return {
      id: `urn:uuid:${deviceId}`,
      name: Device.deviceName || Device.modelName || Platform.OS,
    }
  })()
  pending = request

  try {
    return await request
  } catch (error) {
    if (pending === request) pending = null
    throw error
  }
}
