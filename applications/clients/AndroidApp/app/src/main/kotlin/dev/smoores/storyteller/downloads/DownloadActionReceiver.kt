package dev.smoores.storyteller.downloads

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import dev.smoores.storyteller.bridge.StorytellerBridgeClient
import dev.smoores.storyteller.model.BookID
import dev.smoores.storyteller.model.DownloadOperation
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/** Handles the download notification's Cancel action. */
class DownloadActionReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ACTION_CANCEL) return
        val operation = DownloadOperation(
            bookID = BookID(
                sourceID = intent.getStringExtra(EXTRA_SOURCE_ID) ?: return,
                uuid = intent.getStringExtra(EXTRA_BOOK_ID) ?: return,
            ),
            category = intent.getStringExtra(EXTRA_CATEGORY) ?: return,
        )
        val pending = goAsync()
        val client = StorytellerBridgeClient(context.applicationContext)
        CoroutineScope(Dispatchers.Default).launch {
            try {
                // Cheap when the download job or service already started Swift.
                client.bootstrap()
                client.cancelDownload(operation)
            } catch (error: Exception) {
                Log.e("StorytellerDownloads", "Could not cancel download", error)
            } finally {
                client.close()
                pending.finish()
            }
        }
    }

    companion object {
        private const val ACTION_CANCEL = "dev.smoores.storyteller.action.CANCEL_DOWNLOAD"
        private const val EXTRA_BOOK_ID = "bookID"
        private const val EXTRA_SOURCE_ID = "sourceID"
        private const val EXTRA_CATEGORY = "category"

        fun cancelIntent(context: Context, operation: DownloadOperation): PendingIntent {
            val intent = Intent(context, DownloadActionReceiver::class.java)
                .setAction(ACTION_CANCEL)
                .putExtra(EXTRA_BOOK_ID, operation.bookID.uuid)
                .putExtra(EXTRA_SOURCE_ID, operation.bookID.sourceID)
                .putExtra(EXTRA_CATEGORY, operation.category)
            return PendingIntent.getBroadcast(
                context,
                operation.hashCode(),
                intent,
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            )
        }
    }
}
