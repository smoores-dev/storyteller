import { isRejectedWithValue } from "@reduxjs/toolkit"
import { toast } from "sonner"

import { DEMO_READ_ONLY_CODE } from "@/demoReadOnlyCode"
import { api } from "@/store/api"

import { startAppListening } from "./listenerMiddleware"

const TOAST_ID = "demo-read-only"

function demoMessage(payload: unknown) {
  const data = (payload as { data?: { code?: string; message?: string } }).data
  return data?.code === DEMO_READ_ONLY_CODE ? data.message : undefined
}

startAppListening({
  matcher: isRejectedWithValue,
  effect: (action) => {
    if (api.endpoints.updatePosition.matchRejected(action)) return

    const message = demoMessage(action.payload)
    if (message) toast.error(message, { id: TOAST_ID })
  },
})
