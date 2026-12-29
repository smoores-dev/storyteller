package dev.smoores.storyteller.downloads

import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.annotation.RequiresApi
import androidx.core.content.ContextCompat
import dev.smoores.storyteller.model.DownloadUpdate

/**
 * Keeps the app process alive while Swift's DownloadManager transfers books.
 *
 * Swift does the transfer in-process (libcurl), so Android only needs a reason
 * not to freeze or kill the process: a user-initiated data transfer job on
 * API 34+, a dataSync foreground service below that.
 */
object DownloadKeepAlive {
    private const val TAG = "StorytellerDownloads"
    // Job ids only need to be unique within this namespace.
    private const val JOB_NAMESPACE = "downloads"
    private const val JOB_ID = 1

    /**
     * Whether any download still needs the process. Paused only means
     * "interrupted" while pause is hidden in the UI (the retry loop resumes it).
     */
    fun needsKeepAlive(updates: Collection<DownloadUpdate>): Boolean = updates.any { update ->
        when (update.state) {
            "queued", "downloading", "importing", "paused" -> true
            "failed" -> update.willAutoRetry
            else -> false
        }
    }

    /**
     * Starts the job or service if it isn't already running.
     */
    fun ensureRunning(context: Context, updates: Collection<DownloadUpdate> = emptyList()) {
        val appContext = context.applicationContext
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                scheduleTransferJob(appContext, updates)
            } else {
                ContextCompat.startForegroundService(
                    appContext,
                    Intent(appContext, DownloadForegroundService::class.java),
                )
            }
        } catch (error: IllegalStateException) {
            // ForegroundServiceStartNotAllowedException (API 31+) is an
            // IllegalStateException; MainActivity.onStart retries next time.
            Log.w(TAG, "Could not keep downloads alive", error)
        } catch (error: IllegalArgumentException) {
            Log.w(TAG, "Could not schedule download job", error)
        } catch (error: SecurityException) {
            Log.w(TAG, "Not allowed to keep downloads alive", error)
        }
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private fun scheduleTransferJob(context: Context, updates: Collection<DownloadUpdate>) {
        val scheduler = context.getSystemService(JobScheduler::class.java)
            .forNamespace(JOB_NAMESPACE)
        // Scheduling the same id replaces a running job, which would stop it, so
        // only schedule when none is pending or running.
        if (scheduler.getPendingJob(JOB_ID) != null) return

        val remaining = updates.sumOf { update ->
            val expected = update.expectedBytes ?: return@sumOf 0L
            (expected - update.receivedBytes).coerceAtLeast(0)
        }
        val job = JobInfo.Builder(
            JOB_ID,
            ComponentName(context, DownloadTransferJobService::class.java),
        )
            .setUserInitiated(true)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setEstimatedNetworkBytes(
                if (remaining > 0) remaining else JobInfo.NETWORK_BYTES_UNKNOWN.toLong(),
                0L,
            )
            .build()
        if (scheduler.schedule(job) != JobScheduler.RESULT_SUCCESS) {
            Log.w(TAG, "Download job was not scheduled")
        }
    }
}
