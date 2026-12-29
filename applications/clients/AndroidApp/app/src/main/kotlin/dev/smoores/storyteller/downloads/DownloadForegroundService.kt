package dev.smoores.storyteller.downloads

import android.annotation.SuppressLint
import android.app.Notification
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat

/**
 * API 28–33: a dataSync foreground service that keeps the process alive while
 * Swift's DownloadManager downloads. Unlike the API 34+ job it isn't restarted
 * reliably after process death; MainActivity.onStart starts it again.
 */
class DownloadForegroundService : Service() {
    private var controller: DownloadSessionController? = null
    private var wakeLock: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        val session = DownloadSessionController(
            context = this,
            publish = { notification, _ -> post(notification) },
            finished = {
                ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
                stopSelf()
            },
        )
        if (!enterForeground(session.initialNotification())) return
        controller = session
        acquireWakeLock()
        session.start()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        controller?.let { enterForeground(it.initialNotification()) }
        return START_STICKY
    }

    override fun onDestroy() {
        controller?.stop()
        controller = null
        releaseWakeLock()
        super.onDestroy()
    }

    private fun enterForeground(notification: Notification): Boolean = try {
        ServiceCompat.startForeground(
            this,
            DownloadNotifications.NOTIFICATION_ID,
            notification,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
            } else {
                0
            },
        )
        true
    } catch (error: RuntimeException) {
        // A START_STICKY restart from the background can be refused on API 31+.
        Log.w(TAG, "Could not enter the foreground", error)
        stopSelf()
        false
    }

    @SuppressLint("MissingPermission")
    private fun post(notification: Notification) {
        try {
            NotificationManagerCompat.from(this)
                .notify(DownloadNotifications.NOTIFICATION_ID, notification)
        } catch (error: SecurityException) {
            // POST_NOTIFICATIONS denied (API 33): downloads continue without updates.
            Log.i(TAG, "Download notification not shown", error)
        }
    }

    // A foreground service keeps the process alive, not the CPU awake: with the
    // screen off the CPU would sleep and stall the transfer. The API 34+ job gets
    // this from JobScheduler.
    private fun acquireWakeLock() {
        wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Storyteller:downloads")
            .apply {
                setReferenceCounted(false)
                acquire(WAKE_LOCK_TIMEOUT_MS)
            }
    }

    private fun releaseWakeLock() {
        wakeLock?.takeIf { it.isHeld }?.release()
        wakeLock = null
    }

    private companion object {
        const val TAG = "StorytellerDownloads"
        const val WAKE_LOCK_TIMEOUT_MS = 6 * 60 * 60 * 1000L
    }
}
