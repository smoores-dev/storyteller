package dev.smoores.storyteller.downloads

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import dev.smoores.storyteller.MainActivity
import dev.smoores.storyteller.model.DownloadOperation
import dev.smoores.storyteller.model.DownloadUpdate
import java.util.Locale

data class DownloadNotificationContent(
    val title: String,
    val text: String,
    /** 0–100, or null when the size isn't known. */
    val progress: Int?,
    /** The download the Cancel action cancels; only offered for a single download. */
    val cancelTarget: DownloadOperation?,
    /** One line per book for the expanded view; empty for a single download. */
    val lines: List<String> = emptyList(),
)

/** Where tapping a download notification takes the user. */
enum class DownloadsDestination(val action: String) {
    /** The Downloading screen, where failures are retried. */
    Downloading("dev.smoores.storyteller.action.OPEN_DOWNLOADS"),
    /** The library's Downloaded tab. */
    Downloaded("dev.smoores.storyteller.action.OPEN_DOWNLOADED"),
    ;

    companion object {
        fun forAction(action: String?): DownloadsDestination? = entries.firstOrNull { it.action == action }
    }
}

/** What the notification left behind when a session ends, or null for none. */
data class DownloadFinishedContent(
    val title: String,
    val text: String,
    val opens: DownloadsDestination,
)

/**
 * The downloads of one keep-alive session. DownloadManager drops a record as
 * soon as it completes or is canceled, so this remembers what finished:
 * a record that disappears straight after importing was downloaded; one that
 * disappears from any other state was canceled and is forgotten. Finished
 * books stay in the totals so the progress bar never goes backwards.
 */
class DownloadSession private constructor(
    val current: List<DownloadUpdate>,
    private val lastSeen: Map<DownloadOperation, DownloadUpdate>,
    private val completedByOperation: Map<DownloadOperation, DownloadUpdate>,
    private val failedByOperation: Map<DownloadOperation, DownloadUpdate>,
) {
    constructor() : this(emptyList(), emptyMap(), emptyMap(), emptyMap())

    val completed: Collection<DownloadUpdate> get() = completedByOperation.values
    /** Downloads that gave up during this session, not ones already failed before it. */
    val failed: Collection<DownloadUpdate> get() = failedByOperation.values

    fun apply(updates: List<DownloadUpdate>): DownloadSession {
        val present = updates.associateBy { it.operation }
        val completed = LinkedHashMap(completedByOperation)
        val failed = LinkedHashMap(failedByOperation)
        for ((operation, previous) in lastSeen) {
            if (operation !in present && previous.state == "importing") {
                completed[operation] = previous
            }
        }
        for (update in updates) {
            val operation = update.operation
            completed.remove(operation)
            if (update.isGivenUp) {
                val before = lastSeen[operation]
                if (before != null && !before.isGivenUp) failed[operation] = update
            } else {
                failed.remove(operation)
            }
        }
        failed.keys.retainAll(present.keys)
        return DownloadSession(updates, present, completed, failed)
    }
}

private val DownloadUpdate.isGivenUp: Boolean
    get() = state == "failed" && !willAutoRetry

object DownloadNotifications {
    const val CHANNEL_ID = "downloads"
    const val NOTIFICATION_ID = 0x444C // "DL"
    const val FINISHED_NOTIFICATION_ID = 0x444D
    // Whole percent: finer steps only make System UI redraw more often.
    const val PROGRESS_MAX = 100
    // System UI shows up to 7 expanded lines, but the docs promise 5.
    const val MAX_LINES = 5

    fun content(
        updates: Collection<DownloadUpdate>,
        completed: Collection<DownloadUpdate> = emptyList(),
    ): DownloadNotificationContent {
        val active = updates.filterNot { it.isGivenUp }
        val total = active.size + completed.size
        if (total == 0) {
            return DownloadNotificationContent(
                title = "Preparing downloads",
                text = "",
                progress = null,
                cancelTarget = null,
            )
        }

        // Progress is a percentage everywhere; byte counts are on the Downloading screen.
        if (total == 1) {
            val update = active.singleOrNull() ?: completed.single()
            return DownloadNotificationContent(
                title = update.bookTitle.ifBlank { "Downloading" },
                text = status(update),
                progress = percentOf(update),
                cancelTarget = update.operation.takeIf { active.isNotEmpty() },
            )
        }

        // A finished book counts as fully received.
        val received = active.sumOf { it.receivedBytes } +
            completed.sumOf { it.expectedBytes ?: it.receivedBytes }
        val expected = (active + completed).map { it.expectedBytes }
            .takeIf { sizes -> sizes.all { it != null } }
            ?.sumOf { it ?: 0L }
        val progress = progressOf(received, expected)
        val done = if (completed.isEmpty()) null else "${completed.size} of $total done"

        // Finished books go last, so they are the first folded into "+N more".
        val ordered = active.sortedBy { lineRank(it) }.map(::line) +
            completed.map { "Done · ${it.bookTitle.ifBlank { "Book" }}" }
        val lines = if (ordered.size <= MAX_LINES) {
            ordered
        } else {
            ordered.take(MAX_LINES - 1) + "+${ordered.size - (MAX_LINES - 1)} more"
        }
        return DownloadNotificationContent(
            title = "Downloading $total books",
            text = listOfNotNull(done, progress?.let { "$it%" }).joinToString(" · "),
            progress = progress,
            cancelTarget = null,
            lines = lines,
        )
    }

    fun finished(
        completed: Collection<DownloadUpdate>,
        failed: Collection<DownloadUpdate>,
    ): DownloadFinishedContent? {
        if (failed.isNotEmpty()) {
            val title = if (failed.size == 1) {
                "Couldn't download ${failed.single().bookTitle.ifBlank { "a book" }}"
            } else {
                "${failed.size} downloads failed"
            }
            val downloaded = if (completed.isEmpty()) null else "${completed.size} downloaded"
            return DownloadFinishedContent(
                title = title,
                text = listOfNotNull(downloaded, "Tap to retry").joinToString(" · "),
                opens = DownloadsDestination.Downloading,
            )
        }
        return when (completed.size) {
            0 -> null
            1 -> DownloadFinishedContent(
                title = completed.single().bookTitle.ifBlank { "Book" },
                text = "Download complete",
                opens = DownloadsDestination.Downloaded,
            )
            else -> DownloadFinishedContent(
                title = "Downloaded ${completed.size} books",
                text = completed.joinToString(", ") { it.bookTitle },
                opens = DownloadsDestination.Downloaded,
            )
        }
    }

    private fun lineRank(update: DownloadUpdate): Int = when (update.state) {
        "downloading" -> 0
        "importing" -> 1
        "queued" -> 2
        "paused" -> 3
        else -> 4
    }

    // Status first: System UI cuts a line off at the end, so a long title
    // must not push the status out of view.
    private fun line(update: DownloadUpdate): String =
        "${status(update)} · ${update.bookTitle.ifBlank { "Book" }}"

    private fun status(update: DownloadUpdate): String =
        stateLabel(update) ?: percentOf(update)?.let { "$it%" } ?: "Downloading"

    private fun percentOf(update: DownloadUpdate): Int? =
        progressOf(update.receivedBytes, update.expectedBytes)
            ?: update.progress?.takeIf { it > 0 }
                ?.let { (it * PROGRESS_MAX).toInt().coerceIn(0, PROGRESS_MAX) }

    fun stateLabel(update: DownloadUpdate): String? = when (update.state) {
        "queued" -> "Waiting"
        // Pause isn't offered to the user yet, so a paused download was
        // interrupted and is waiting for the retry loop or the network.
        "paused" -> "Waiting to resume"
        "importing" -> "Importing"
        "failed" -> if (update.willAutoRetry) "Retrying soon" else "Failed"
        else -> null
    }

    fun byteSummary(update: DownloadUpdate): String? {
        val expected = update.expectedBytes
        return when {
            expected != null && expected > 0 ->
                "${formatBytes(update.receivedBytes)} of ${formatBytes(expected)}"
            update.receivedBytes > 0 -> formatBytes(update.receivedBytes)
            else -> null
        }
    }

    fun formatBytes(bytes: Long): String {
        val units = listOf("B", "KB", "MB", "GB")
        var value = bytes.toDouble().coerceAtLeast(0.0)
        var unit = 0
        while (value >= 1000 && unit < units.lastIndex) {
            value /= 1000
            unit++
        }
        return if (unit == 0 || value >= 100) {
            String.format(Locale.US, "%.0f %s", value, units[unit])
        } else {
            String.format(Locale.US, "%.1f %s", value, units[unit])
        }
    }

    private fun progressOf(received: Long, expected: Long?): Int? {
        if (expected == null || expected <= 0) return null
        return (received.toDouble() / expected * PROGRESS_MAX).toInt().coerceIn(0, PROGRESS_MAX)
    }

    fun ensureChannel(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "Downloads", NotificationManager.IMPORTANCE_LOW).apply {
                description = "Progress of books downloading to this device"
                setShowBadge(false)
            },
        )
    }

    /** The dismissable notification left when a session ends. */
    fun buildFinished(context: Context, content: DownloadFinishedContent): Notification {
        val appContext = context.applicationContext
        ensureChannel(appContext)
        val intent = Intent(appContext, MainActivity::class.java)
            .setAction(content.opens.action)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return NotificationCompat.Builder(appContext, CHANNEL_ID)
            .setSmallIcon(dev.smoores.storyteller.R.drawable.ic_notification_download)
            .setContentTitle(content.title)
            .setContentText(content.text)
            .setAutoCancel(true)
            .setSilent(true)
            .setContentIntent(
                PendingIntent.getActivity(
                    appContext,
                    // Distinct from the ongoing notification's request code 0.
                    1 + content.opens.ordinal,
                    intent,
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
                ),
            )
            .build()
    }
}

/**
 * Builds the download notification for one keep-alive session from a single
 * [NotificationCompat.Builder]. Everything fixed is set once; each update only
 * changes the text, progress, expanded lines and Cancel action. The timestamp is fixed too: a
 * new one on every update makes System UI re-rank the notification.
 * Not thread-safe: callers serialize access.
 */
class DownloadNotificationBuilder(context: Context) {
    private val appContext = context.applicationContext
    private var cancelTarget: DownloadOperation? = null
    private var lines: List<String> = emptyList()

    private val builder: NotificationCompat.Builder = run {
        DownloadNotifications.ensureChannel(appContext)
        val openIntent = Intent(appContext, MainActivity::class.java)
            .setAction(DownloadsDestination.Downloading.action)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        NotificationCompat.Builder(appContext, DownloadNotifications.CHANNEL_ID)
            .setSmallIcon(dev.smoores.storyteller.R.drawable.ic_notification_download)
            .setWhen(System.currentTimeMillis())
            .setShowWhen(false)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(
                PendingIntent.getActivity(
                    appContext,
                    0,
                    openIntent,
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
                ),
            )
    }

    fun build(content: DownloadNotificationContent): Notification {
        builder
            .setContentTitle(content.title)
            .setContentText(content.text)
            .setProgress(
                DownloadNotifications.PROGRESS_MAX,
                content.progress ?: 0,
                content.progress == null,
            )
        if (content.lines != lines) {
            lines = content.lines
            builder.setStyle(
                if (lines.isEmpty()) {
                    null
                } else {
                    NotificationCompat.InboxStyle().also { style -> lines.forEach(style::addLine) }
                },
            )
        }
        if (content.cancelTarget != cancelTarget) {
            cancelTarget = content.cancelTarget
            builder.clearActions()
            content.cancelTarget?.let { operation ->
                builder.addAction(
                    0,
                    "Cancel",
                    DownloadActionReceiver.cancelIntent(appContext, operation),
                )
            }
        }
        return builder.build()
    }
}
