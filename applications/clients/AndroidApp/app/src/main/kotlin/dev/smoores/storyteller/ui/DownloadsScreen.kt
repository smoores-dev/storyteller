package dev.smoores.storyteller.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import dev.smoores.storyteller.downloads.DownloadNotifications
import dev.smoores.storyteller.model.DownloadOperation
import dev.smoores.storyteller.model.DownloadUpdate

/** Downloads that haven't finished yet, like the iOS CurrentlyDownloadingView. */
@Composable
internal fun DownloadsScreen(
    downloads: List<DownloadUpdate>,
    resume: (DownloadOperation) -> Unit,
    cancel: (DownloadOperation) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (downloads.isEmpty()) {
        Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text(
                "No active downloads",
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        return
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(vertical = 8.dp),
    ) {
        items(downloads, key = { it.operation.toString() }) { download ->
            DownloadRow(
                download = download,
                resume = { resume(download.operation) },
                cancel = { cancel(download.operation) },
            )
            HorizontalDivider(modifier = Modifier.padding(horizontal = 16.dp))
        }
    }
}

@Composable
private fun DownloadRow(
    download: DownloadUpdate,
    resume: () -> Unit,
    cancel: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 16.dp, end = 4.dp, top = 12.dp, bottom = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                download.bookTitle.ifBlank { "Untitled" },
                style = MaterialTheme.typography.titleSmall,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                listOfNotNull(categoryLabel(download.operation.category), rowStateLabel(download))
                    .joinToString(" · "),
                style = MaterialTheme.typography.bodySmall,
                color = if (download.state == "failed" && !download.willAutoRetry) {
                    MaterialTheme.colorScheme.error
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                },
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(6.dp))
            val fraction = download.fraction()
            if (fraction != null) {
                LinearProgressIndicator(
                    progress = { fraction },
                    modifier = Modifier.fillMaxWidth(),
                )
            } else if (download.state == "queued" || download.state == "downloading" ||
                download.state == "importing"
            ) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
            }
            DownloadNotifications.byteSummary(download)?.let { bytes ->
                Spacer(Modifier.height(4.dp))
                Text(
                    bytes,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        Spacer(Modifier.width(8.dp))
        Row(
            verticalAlignment = Alignment.CenterVertically,
        ) {
            when (download.state) {
                "paused" -> TextButton(onClick = resume) { Text("Resume") }
                "failed" -> TextButton(onClick = resume) { Text("Retry") }
            }
            if (download.state != "importing") {
                IconButton(onClick = cancel) {
                    Icon(Icons.Default.Close, contentDescription = "Cancel download")
                }
            }
        }
    }
}

private fun DownloadUpdate.fraction(): Float? {
    val expected = expectedBytes
    if (expected != null && expected > 0 && receivedBytes > 0) {
        return (receivedBytes.toDouble() / expected).toFloat().coerceIn(0f, 1f)
    }
    return progress?.takeIf { it > 0 }?.toFloat()?.coerceIn(0f, 1f)
}

private fun rowStateLabel(download: DownloadUpdate): String = when (download.state) {
    "downloading" -> "Downloading"
    "failed" -> buildString {
        append(if (download.willAutoRetry) "Retrying soon" else "Failed")
        download.error?.takeIf { it.isNotBlank() }?.let { append(": ").append(it) }
    }
    else -> DownloadNotifications.stateLabel(download) ?: download.state
}

private fun categoryLabel(category: String): String? = when (category) {
    "ebook" -> "Ebook"
    "audio" -> "Audiobook"
    "synced" -> "Readaloud"
    else -> null
}
