import * as BackgroundTask from "expo-background-task"
import * as TaskManager from "expo-task-manager"

import {
  syncPositions,
  syncStatuses,
} from "@/store/listeners/positionSyncListener"
import { syncProgressV3 } from "@/store/progressSync"
import { store } from "@/store/store"

const BACKGROUND_POSITION_SYNC_TASK = "background-position-sync"

TaskManager.defineTask(BACKGROUND_POSITION_SYNC_TASK, async () => {
  store.getState()

  await syncPositions(store.dispatch, store.getState())
  await syncStatuses(store.dispatch)
  await syncProgressV3(
    { dispatch: store.dispatch, getState: () => store.getState() },
    { flushAll: true },
  )

  return BackgroundTask.BackgroundTaskResult.Success
})

export async function registerBackgroundTaskAsync() {
  BackgroundTask.registerTaskAsync(BACKGROUND_POSITION_SYNC_TASK, {
    minimumInterval: 30,
  })
}
