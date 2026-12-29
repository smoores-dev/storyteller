package dev.smoores.storyteller.downloads

import android.annotation.SuppressLint
import android.app.Notification
import android.content.Context
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import dev.smoores.storyteller.bridge.StorytellerBridgeClient
import dev.smoores.storyteller.model.DownloadUpdate
import dev.smoores.storyteller.platform.AndroidNetworkMonitor
import java.util.concurrent.atomic.AtomicBoolean
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.consumeAsFlow
import kotlinx.coroutines.flow.distinctUntilChangedBy
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.flow.runningFold
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.milliseconds

/**
 * The part of keeping downloads alive that the API 34+ job and the API 28–33
 * foreground service share: start Swift, watch DownloadManager, keep the
 * notification current, and say when nothing needs the process anymore.
 */
class DownloadSessionController(
    context: Context,
    /** Called with each changed notification, at most twice a second. */
    private val publish: (Notification, List<DownloadUpdate>) -> Unit,
    /** Called once when no download needs the process; the host stops itself. */
    private val finished: () -> Unit,
) {
    private val appContext = context.applicationContext
    private val client = StorytellerBridgeClient(appContext)
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    // Only the publishing collector uses it, one notification at a time.
    private val notificationBuilder = DownloadNotificationBuilder(appContext)
    private val done = AtomicBoolean(false)

    // What the host re-posts when it has to show a notification again.
    @Volatile
    private var lastNotification: Notification? = null

    private val networkListener: (Boolean) -> Unit = { available ->
        if (available && !done.get()) {
            scope.launch {
                runCatching { client.resumeInterruptedDownloads() }
                    .onFailure { Log.w(TAG, "Could not resume after network returned", it) }
            }
        }
    }

    fun initialNotification(): Notification = lastNotification
        ?: DownloadNotificationBuilder(appContext)
            .build(DownloadNotifications.content(emptyList()))

    fun start() {
        NotificationManagerCompat.from(appContext)
            .cancel(DownloadNotifications.FINISHED_NOTIFICATION_ID)
        AndroidNetworkMonitor.addAvailabilityListener(networkListener)

        val latest = MutableSharedFlow<DownloadSession>(
            replay = 1,
            onBufferOverflow = BufferOverflow.DROP_OLDEST,
        )

        // Folds every update, in order, and decides when the session ends.
        scope.launch {
            try {
                val updates = Channel<List<DownloadUpdate>>(Channel.UNLIMITED)
                client.bootstrap()
                client.observeDownloadsInBackground { updates.trySend(it) }
                client.resumeInterruptedDownloads()
                client.publishDownloadState()

                val initial = generateSequence { updates.tryReceive().getOrNull() }
                    .fold(DownloadSession()) { folded, batch -> folded.apply(batch) }
                updates.consumeAsFlow()
                    .runningFold(initial) { session, batch -> session.apply(batch) }
                    .collect { session ->
                        if (DownloadKeepAlive.needsKeepAlive(session.current)) {
                            latest.tryEmit(session)
                        } else {
                            finishOnce(report = session)
                        }
                    }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                Log.e(TAG, "Could not start background downloads", error)
                finishOnce(report = null)
            }
        }

        latest
            .map { DownloadNotifications.content(it.current, it.completed) to it.current }
            .distinctUntilChangedBy { (content, _) -> content }
            .conflate()
            .onEach { (content, updates) ->
                if (done.get()) return@onEach
                val notification = notificationBuilder.build(content)
                lastNotification = notification
                runCatching { publish(notification, updates) }
                    .onFailure { Log.w(TAG, "Could not update download notification", it) }
                delay(PUBLISH_INTERVAL)
            }
            .launchIn(scope)
    }

    fun stop() {
        done.set(true)
        AndroidNetworkMonitor.removeAvailabilityListener(networkListener)
        client.close()
        scope.cancel()
    }

    /** Posts the summary of [report] unless it's null, then tells the host to stop. */
    private fun finishOnce(report: DownloadSession?) {
        if (!done.compareAndSet(false, true)) return
        report?.let(::postFinished)
        finished()
    }

    // A different id from the ongoing notification, which ends with the session.
    @SuppressLint("MissingPermission")
    private fun postFinished(session: DownloadSession) {
        val content = DownloadNotifications.finished(session.completed, session.failed) ?: return
        try {
            NotificationManagerCompat.from(appContext).notify(
                DownloadNotifications.FINISHED_NOTIFICATION_ID,
                DownloadNotifications.buildFinished(appContext, content),
            )
        } catch (error: SecurityException) {
            // POST_NOTIFICATIONS denied (API 33+): the Downloading screen still shows it.
            Log.i(TAG, "Download summary not shown", error)
        }
    }

    private companion object {
        const val TAG = "StorytellerDownloads"
        val PUBLISH_INTERVAL = 500.milliseconds
    }
}
