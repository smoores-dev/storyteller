package dev.smoores.storyteller.downloads

import android.app.job.JobParameters
import android.app.job.JobService
import android.os.Build
import androidx.annotation.RequiresApi

/**
 * API 34+: a user-initiated data transfer job that keeps the process alive
 * while Swift's DownloadManager downloads. JobScheduler restarts it (and the
 * process) after the system stops it, so interrupted downloads continue.
 */
@RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
class DownloadTransferJobService : JobService() {
    private var controller: DownloadSessionController? = null

    override fun onStartJob(params: JobParameters): Boolean {
        controller?.stop()
        lateinit var session: DownloadSessionController
        session = DownloadSessionController(
            context = this,
            publish = { notification, updates ->
                setNotification(
                    params,
                    DownloadNotifications.NOTIFICATION_ID,
                    notification,
                    JOB_END_NOTIFICATION_POLICY_REMOVE,
                )
                updateTransferredNetworkBytes(
                    params,
                    updates.sumOf { it.receivedBytes },
                    0,
                )
            },
            finished = {
                session.stop()
                if (controller === session) controller = null
                jobFinished(params, false)
            },
        )
        controller = session
        // A user-initiated job must post its notification promptly.
        setNotification(
            params,
            DownloadNotifications.NOTIFICATION_ID,
            session.initialNotification(),
            JOB_END_NOTIFICATION_POLICY_REMOVE,
        )
        session.start()
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean {
        controller?.stop()
        controller = null
        // Reschedule unless the user stopped it from the Task Manager.
        return params.stopReason != JobParameters.STOP_REASON_USER
    }

    override fun onDestroy() {
        controller?.stop()
        controller = null
        super.onDestroy()
    }
}
