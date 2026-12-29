package dev.smoores.storyteller.ui

import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.edit
import androidx.core.graphics.drawable.toBitmap
import java.net.URI
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

internal const val DICTIONARY_KEY = "dictionary"
internal const val CUSTOM_PREFIX_KEY = "dictionaryUrlPrefix"
internal const val CUSTOM_DICTIONARY = "custom"

internal const val WIKTIONARY_PREFIX = "https://en.wiktionary.org/w/index.php?go=Go&search="

private val webDictionaries = mapOf(
    WIKTIONARY_PREFIX to "Wiktionary",
    "https://www.dictionary.com/browse/" to "Dictionary.com",
    "https://www.merriam-webster.com/dictionary/" to "Merriam-Webster",
)

private class DictionaryApp(val name: String, val icon: ImageBitmap)

internal fun dictionaryUrl(prefix: String?, text: String): String? {
    if (prefix == null) return null
    val uri = runCatching { URI(prefix.trim()) }.getOrNull() ?: return null
    if (uri.scheme !in listOf("https", "http") || uri.host == null || uri.userInfo != null) return null
    // Keep the word out of the hostname even when only a domain was entered.
    val slash = if (uri.rawPath.isEmpty() && uri.rawQuery == null && uri.rawFragment == null) "/" else ""
    return uri.toASCIIString() + slash + Uri.encode(text.trim())
}

internal fun dictionaryIntents(text: String, packageName: String? = null) = buildList {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        add(Intent(Intent.ACTION_DEFINE).setPackage(packageName).putExtra(Intent.EXTRA_TEXT, text))
    }
    add(processTextIntent(text).setPackage(packageName))
}

/** Apps to try in order, then the page to open if none of them can be started. */
internal class DictionaryLookup(val appIntents: List<Intent>, val webUrl: String)

internal fun dictionaryLookup(context: Context, text: String): DictionaryLookup {
    val prefs = context.getSharedPreferences("readerControls", Context.MODE_PRIVATE)
    val choice = prefs.getString(DICTIONARY_KEY, null)
    val automatic = automaticLookup(context, text)
    if (choice == null) return automatic
    if (choice.startsWith("app:")) {
        val chosen = dictionaryIntents(text, choice.removePrefix("app:"))
            .filter { it.resolveActivity(context.packageManager) != null }
        // Automatic is also the fallback if the selected app was removed or can't be opened.
        return DictionaryLookup(chosen + automatic.appIntents, automatic.webUrl)
    }
    val prefix = if (choice == CUSTOM_DICTIONARY) prefs.getString(CUSTOM_PREFIX_KEY, null) else choice
    return dictionaryUrl(prefix, text)?.let { DictionaryLookup(emptyList(), it) } ?: automatic
}

private fun automaticLookup(context: Context, text: String): DictionaryLookup {
    val appIntents = buildList {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val define = Intent(Intent.ACTION_DEFINE).putExtra(Intent.EXTRA_TEXT, text)
            val handler = define.resolveActivity(context.packageManager)
            if (handler != null && handler.packageName != "com.google.android.googlequicksearchbox") {
                add(define)
            }
        }
    }
    return DictionaryLookup(appIntents, WIKTIONARY_PREFIX + Uri.encode(text.trim()))
}

// False for activities that are private to their app or require permissions Storyteller doesn't have.
internal fun canStart(context: Context, activity: ActivityInfo): Boolean =
    activity.exported &&
        (activity.permission == null ||
            context.checkSelfPermission(activity.permission) == PackageManager.PERMISSION_GRANTED)

private fun dictionaryApps(context: Context): Map<String, DictionaryApp> {
    val pm = context.packageManager
    return dictionaryIntents("").flatMap { pm.queryIntentActivities(it, PackageManager.MATCH_DEFAULT_ONLY) }
        .filter { canStart(context, it.activityInfo) }
        .distinctBy { it.activityInfo.packageName }
        .associate {
            val app = it.activityInfo.applicationInfo
            "app:" + app.packageName to DictionaryApp(
                name = app.loadLabel(pm).toString(),
                icon = app.loadIcon(pm).toBitmap(96, 96).asImageBitmap(),
            )
        }
}

@Composable
private fun DictionaryAppIcon(app: DictionaryApp) {
    Image(app.icon, contentDescription = null, Modifier.padding(end = 8.dp).size(24.dp))
}

@Composable
private fun DictionarySectionTitle(title: String) {
    HorizontalDivider(Modifier.padding(vertical = 8.dp))
    Text(title, style = MaterialTheme.typography.titleSmall)
}

@Composable
private fun DictionaryOption(
    title: String,
    selected: Boolean,
    onClick: () -> Unit,
    subtitle: String? = null,
    app: DictionaryApp? = null,
    onEdit: (() -> Unit)? = null,
) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Row(
            Modifier.weight(1f)
                .selectable(selected = selected, role = Role.RadioButton, onClick = onClick)
                .padding(vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            RadioButton(selected = selected, onClick = null, Modifier.padding(end = 16.dp))
            app?.let { DictionaryAppIcon(it) }
            Column {
                Text(title, style = MaterialTheme.typography.bodyLarge)
                subtitle?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            }
        }
        if (onEdit != null) {
            VerticalDivider(Modifier.padding(start = 8.dp).height(32.dp))
            IconButton(onClick = onEdit) { Icon(Icons.Outlined.Edit, contentDescription = "Edit $title") }
        }
    }
}

@Composable
internal fun DictionaryPicker() {
    val context = LocalContext.current
    val prefs = remember(context) { context.getSharedPreferences("readerControls", Context.MODE_PRIVATE) }
    var choice by remember { mutableStateOf(prefs.getString(DICTIONARY_KEY, null)) }
    var picking by rememberSaveable { mutableStateOf(false) }
    var editing by rememberSaveable { mutableStateOf(false) }
    var prefix by rememberSaveable { mutableStateOf("") }
    var apps by remember(context) { mutableStateOf<Map<String, DictionaryApp>?>(null) }
    LaunchedEffect(context, picking) {
        if (picking || choice?.startsWith("app:") == true) {
            apps = withContext(Dispatchers.IO) { dictionaryApps(context) }
        }
    }
    val customPrefix = prefs.getString(CUSTOM_PREFIX_KEY, null)
    val selectedApp = apps?.get(choice)
    val label = when (choice) {
        null -> "Automatic"
        CUSTOM_DICTIONARY -> "Custom URL"
        else -> {
            webDictionaries[choice] ?: selectedApp?.name ?: if (apps == null) "Loading…" else "Automatic (app unavailable)"
        }
    }

    fun select(value: String?) {
        prefs.edit { putString(DICTIONARY_KEY, value) }
        choice = value
        picking = false
        editing = false
    }

    fun editCustomUrl() {
        prefix = customPrefix.orEmpty()
        picking = false
        editing = true
    }

    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text("Dictionary", style = MaterialTheme.typography.bodyLarge)
        Column(Modifier.weight(1f), horizontalAlignment = Alignment.End) {
            TextButton(onClick = { picking = true }) {
                selectedApp?.let { DictionaryAppIcon(it) }
                Text(label)
            }
            if (choice == CUSTOM_DICTIONARY && customPrefix != null) {
                Text(
                    customPrefix,
                    Modifier.padding(horizontal = 12.dp),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.End,
                )
            }
        }
    }
    if (picking) {
        AlertDialog(
            onDismissRequest = { picking = false },
            title = { Text("Dictionary") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState()).selectableGroup()) {
                    DictionaryOption(
                        title = "Automatic",
                        subtitle = "Automatically chooses an app or website for definitions. " +
                            "To use a specific one, select it below.",
                        selected = choice == null,
                        onClick = { select(null) },
                    )
                    DictionarySectionTitle("Websites")
                    webDictionaries.forEach { (url, name) ->
                        DictionaryOption(title = name, selected = choice == url, onClick = { select(url) })
                    }
                    DictionaryOption(
                        title = if (customPrefix == null) "Custom URL…" else "Custom URL",
                        subtitle = customPrefix ?: "Enter a web address",
                        selected = choice == CUSTOM_DICTIONARY,
                        onClick = { if (customPrefix == null) editCustomUrl() else select(CUSTOM_DICTIONARY) },
                        onEdit = if (customPrefix == null) null else ::editCustomUrl,
                    )
                    if (!apps.isNullOrEmpty()) {
                        DictionarySectionTitle("Installed apps")
                        apps.orEmpty().entries.sortedBy { it.value.name.lowercase() }.forEach { (key, app) ->
                            DictionaryOption(title = app.name, app = app, selected = choice == key, onClick = { select(key) })
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { picking = false }) { Text("Cancel") } },
        )
    }
    if (editing) {
        val example = dictionaryUrl(prefix, "example")
        AlertDialog(
            onDismissRequest = { editing = false },
            title = { Text("Custom dictionary") },
            text = {
                OutlinedTextField(
                    value = prefix,
                    onValueChange = { prefix = it },
                    label = { Text("URL prefix") },
                    placeholder = { Text("https://example.org/wiki/") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                    isError = prefix.isNotBlank() && example == null,
                    supportingText = { Text(example ?: "Enter an HTTP or HTTPS URL. The selected word goes at the end.") },
                )
            },
            confirmButton = {
                TextButton(
                    enabled = example != null,
                    onClick = {
                        prefs.edit { putString(CUSTOM_PREFIX_KEY, prefix.trim()) }
                        select(CUSTOM_DICTIONARY)
                    },
                ) { Text("Save") }
            },
            dismissButton = { TextButton(onClick = { editing = false }) { Text("Cancel") } },
        )
    }
}
