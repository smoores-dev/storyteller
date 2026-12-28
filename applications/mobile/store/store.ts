import { configureStore } from "@reduxjs/toolkit"
import { AppState } from "react-native"

import { logger } from "@/logger"
import "react-native-get-random-values"

import { databaseReady } from "./actions"
import { addSleepTimerEventListeners } from "./events/sleepTimerEvents"
import { addStorytellerEventListeners } from "./events/storytellerEvents"
import "./listeners/bookDetailListener"
import "./listeners/bookImportedListener"
import "./listeners/bookOpenListener"
import "./listeners/downloadListener"
import "./listeners/footnotesListener"
import "./listeners/listBooksListener"
import {
  listenerMiddleware,
  startAppListening,
} from "./listeners/listenerMiddleware"
import "./listeners/logsListener"
import "./listeners/playerListeners"
import "./listeners/positionSyncListener"
import "./listeners/progressApplyListener"
import "./listeners/progressSyncListener"
import "./listeners/serverListeners"
import "./listeners/sleepTimerListener"
import "./listeners/syncListeners"
import "./listeners/themeListener"
import { localApi } from "./localApi"
import { syncProgressV3 } from "./progressSync"
import { serverApi } from "./serverApi"
import { bookshelfSlice } from "./slices/bookshelfSlice"
import { sleepTimerSlice } from "./slices/sleepTimerSlice"
import { transferFeedbackSlice } from "./slices/transferFeedbackSlice"

export const store = configureStore({
  reducer: {
    bookshelf: bookshelfSlice.reducer,
    sleepTimer: sleepTimerSlice.reducer,
    transferFeedback: transferFeedbackSlice.reducer,
    [serverApi.reducerPath]: serverApi.reducer,
    [localApi.reducerPath]: localApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
      immutableCheck: false,
    }).concat([
      listenerMiddleware.middleware,
      serverApi.middleware,
      localApi.middleware,
    ]),
  devTools: false,
})

addStorytellerEventListeners(store)
addSleepTimerEventListeners(store)

startAppListening({
  actionCreator: databaseReady,
  effect: (_, listenerApi) => {
    listenerApi.unsubscribe()

    AppState.addEventListener("change", (state) => {
      const context = {
        dispatch: store.dispatch,
        getState: () => store.getState(),
      }
      if (state === "background") {
        void syncProgressV3(context, { flushAll: true }).catch((error) => {
          logger.debug("Failed to flush v3 progress in the background")
          logger.debug(error)
        })
      } else if (state === "active") {
        void syncProgressV3(context, { startup: true }).catch((error) => {
          logger.debug("Failed to start v3 progress sync")
          logger.debug(error)
        })
      }
    })
  },
})
