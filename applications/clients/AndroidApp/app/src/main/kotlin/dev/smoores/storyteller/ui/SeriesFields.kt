package dev.smoores.storyteller.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import dev.smoores.storyteller.model.Book
import dev.smoores.storyteller.model.QuickEditFields
import dev.smoores.storyteller.model.QuickEditResult
import dev.smoores.storyteller.model.SeriesDraft
import dev.smoores.storyteller.model.seriesDrafts
import dev.smoores.storyteller.model.withFeaturedSeries
import kotlinx.coroutines.launch

@Composable
internal fun SeriesFields(
    series: List<SeriesDraft>,
    onChange: (List<SeriesDraft>) -> Unit,
    enabled: Boolean,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        series.forEachIndexed { index, entry ->
            fun update(value: SeriesDraft) {
                onChange(series.toMutableList().apply { this[index] = value })
            }
            Column {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = entry.name,
                        onValueChange = { update(entry.copy(name = it)) },
                        label = { Text("Series name") },
                        singleLine = true,
                        enabled = enabled,
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = entry.position,
                        onValueChange = { update(entry.copy(position = it)) },
                        label = { Text("Position") },
                        singleLine = true,
                        enabled = enabled,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.width(88.dp),
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(
                        checked = entry.featured,
                        onCheckedChange = { selected ->
                            onChange(series.withFeaturedSeries(if (selected) index else null))
                        },
                        enabled = enabled,
                    )
                    Text("Featured", modifier = Modifier.weight(1f))
                    TextButton(
                        onClick = { onChange(series.filterIndexed { i, _ -> i != index }) },
                        enabled = enabled,
                    ) {
                        Text("Remove")
                    }
                }
            }
        }
        TextButton(
            onClick = { onChange(series + SeriesDraft(null, "", "", series.isEmpty())) },
            enabled = enabled,
        ) {
            Text("Add Series")
        }
    }
}

@Composable
internal fun InlineSeriesEditor(
    book: Book,
    save: suspend (Book, QuickEditFields) -> QuickEditResult,
    color: Color,
    summary: @Composable () -> Unit,
) {
    var editing by remember(book.id) { mutableStateOf(false) }
    var series by remember(book.id) { mutableStateOf(book.seriesDrafts()) }
    var saving by remember(book.id) { mutableStateOf(false) }
    var error by remember(book.id) { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    if (!editing) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Spacer(Modifier.width(32.dp))
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.weight(1f, fill = false),
            ) {
                summary()
            }
            Box(
                modifier =
                    Modifier.width(32.dp).height(28.dp).clickable(
                        role = Role.Button,
                        onClickLabel = "Edit series",
                    ) {
                        series = book.seriesDrafts()
                        error = null
                        editing = true
                    },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    Icons.Outlined.Edit,
                    contentDescription = "Edit series",
                    tint = color.copy(alpha = 0.78f),
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    } else {
        Column(Modifier.fillMaxWidth()) {
            SeriesFields(series, onChange = { series = it }, enabled = !saving)
            error?.let {
                Text(it, color = androidx.compose.material3.MaterialTheme.colorScheme.error)
            }
            Row(horizontalArrangement = Arrangement.End, modifier = Modifier.fillMaxWidth()) {
                if (saving) CircularProgressIndicator()
                TextButton(onClick = { editing = false }, enabled = !saving) { Text("Cancel") }
                TextButton(
                    onClick = {
                        saving = true
                        scope.launch {
                            try {
                                val result = save(book, QuickEditFields(series = series))
                                if (result.outcome == "saved") editing = false
                                else error = result.message ?: "Could not save series"
                            } catch (exception: Exception) {
                                error = exception.message ?: "Could not save series"
                            } finally {
                                saving = false
                            }
                        }
                    },
                    enabled = !saving,
                ) {
                    Text("Save")
                }
            }
        }
    }
}
