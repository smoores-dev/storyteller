package dev.smoores.storyteller.ui

import android.content.ClipData
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.LibraryBooks
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.outlined.BrightnessAuto
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.outlined.Palette
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.FileProvider
import dev.smoores.storyteller.R
import dev.smoores.storyteller.data.AUTO_UI_SCALE
import dev.smoores.storyteller.data.AppAppearance
import dev.smoores.storyteller.data.DisplayOptions
import dev.smoores.storyteller.data.EinkOptions
import dev.smoores.storyteller.model.AppSettings
import dev.smoores.storyteller.model.DebugLogState
import dev.smoores.storyteller.model.LiveSyncStatus
import dev.smoores.storyteller.model.ReaderState
import dev.smoores.storyteller.model.StorytellerSettings
import java.io.File
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

private enum class SettingsTab(val title: String, val icon: ImageVector?) {
    Accounts("Accounts", Icons.Outlined.Person),
    General("General", Icons.Outlined.Tune),
    Appearance("Appearance", Icons.Outlined.Palette),
    Books("Books", Icons.AutoMirrored.Outlined.LibraryBooks),
    Player("Player", null),
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun SettingsScreen(
    keepAwake: Boolean,
    updateKeepAwake: (Boolean) -> Unit,
    readerPreferences: ReaderState?,
    editReader: (Boolean, String, Double, String) -> Unit,
    updateAccent: (String) -> Unit,
    updateCoverPlayback: (Boolean?, Boolean?) -> Unit,
    settings: StorytellerSettings,
    settingsLoaded: Boolean,
    saving: Boolean,
    appSettings: AppSettings?,
    modifier: Modifier,
    startBrowserLogin: (String) -> Unit = {},
    signOutBrowserLogin: () -> Unit = {},
    updateAppSettings: (Double?, Double?, Boolean?) -> Unit,
    updateRewind: (Boolean?, Double?, Double?) -> Unit,
    updateLibrarySettings: (String?, Double?, String?) -> Unit,
    updateExperimentalSettings: (Boolean) -> Unit = {},
    setLiveSyncEnabled: (Boolean) -> Unit = {},
    loadLiveSyncStatus: (suspend () -> LiveSyncStatus)? = null,
    loadDebugLog: (suspend () -> DebugLogState)? = null,
    exportDebugLogFile: (suspend () -> String?)? = null,
    clearDebugLog: (suspend () -> Unit)? = null,
    setVerboseLogging: (Boolean) -> Unit = {},
    einkOptions: EinkOptions? = null,
    updateEinkOptions: (EinkOptions) -> Unit = {},
    displayOptions: DisplayOptions = DisplayOptions(),
    automaticUiScale: Float = 1f,
    updateDisplayOptions: (DisplayOptions) -> Unit = {},
) {
    var serverURL by rememberSaveable { mutableStateOf("") }
    var loadedSourceID by rememberSaveable { mutableStateOf<String?>(null) }
    var showSignOutConfirmation by rememberSaveable { mutableStateOf(false) }

    LaunchedEffect(settingsLoaded, settings.sourceID) {
        if (!settingsLoaded) return@LaunchedEffect
        val sourceKey = settings.sourceID ?: "new"
        if (loadedSourceID != sourceKey) {
            serverURL = settings.serverURL
            loadedSourceID = sourceKey
        }
    }

    var tab by rememberSaveable {
        mutableStateOf(if (settings.configured) SettingsTab.General else SettingsTab.Accounts)
    }
    Column(modifier.fillMaxSize()) {
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            Row(
                Modifier.horizontalScroll(rememberScrollState()).widthIn(min = maxWidth),
                horizontalArrangement = Arrangement.SpaceEvenly,
            ) {
                SettingsTab.entries.forEach { item ->
                    val color =
                        if (tab == item) MaterialTheme.colorScheme.primary
                        else MaterialTheme.colorScheme.onSurfaceVariant
                    Column(
                        modifier =
                            Modifier.selectable(
                                    tab == item,
                                    role = Role.Tab,
                                    onClick = { tab = item },
                                )
                                .padding(horizontal = 6.dp, vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        if (item.icon != null) {
                            Icon(item.icon, null, Modifier.size(22.dp), tint = color)
                        } else {
                            Icon(
                                painterResource(R.drawable.ic_readaloud),
                                null,
                                Modifier.size(22.dp),
                                tint = color,
                            )
                        }
                        Text(item.title, style = MaterialTheme.typography.labelSmall, color = color)
                    }
                }
            }
        }
        HorizontalDivider()
        key(tab) {
            Column(
                Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                when (tab) {
                    SettingsTab.Accounts -> {
                        Text(
                            "Add the Storyteller server used by this device. Sign in through your " +
                                "server's web login, including any single sign-on providers.",
                            style = MaterialTheme.typography.bodyMedium,
                        )
                        OutlinedTextField(
                            value = serverURL,
                            onValueChange = { serverURL = it },
                            label = { Text("Server URL") },
                            singleLine = true,
                            keyboardOptions =
                                KeyboardOptions(
                                    keyboardType = KeyboardType.Uri,
                                    imeAction = ImeAction.Next,
                                ),
                            modifier = Modifier.fillMaxWidth(),
                        )
                        Button(
                            onClick = { startBrowserLogin(serverURL) },
                            enabled = !saving && serverURL.isNotBlank(),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                if (settings.usesBrowserLogin) "Sign In Again with Browser"
                                else "Sign In with Browser"
                            )
                        }
                        if (settings.usesBrowserLogin) {
                            Text(
                                "Signed in as ${settings.username} through the browser.",
                                style = MaterialTheme.typography.bodyMedium,
                            )
                            TextButton(
                                onClick = { showSignOutConfirmation = true },
                                enabled = !saving,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text("Sign Out")
                            }
                        }
                        if (settings.configured) {
                            HorizontalDivider(Modifier.padding(vertical = 8.dp))
                            Text("Saved", style = MaterialTheme.typography.titleMedium)
                            val connectionFailed =
                                settings.connectionStatus == "error" || settings.connected == false
                            Text(
                                connectionText(
                                    settings.connectionStatus,
                                    settings.connectionMessage,
                                ),
                                color =
                                    if (connectionFailed) {
                                        MaterialTheme.colorScheme.error
                                    } else {
                                        Color.Unspecified
                                    },
                            )
                        }
                    }
                    SettingsTab.General -> {
                        if (appSettings != null) {
                            Text("Sync", style = MaterialTheme.typography.titleMedium)
                            IntervalPicker(
                                label = "Progress Sync Interval",
                                selected = appSettings.progressSyncIntervalSeconds,
                                onSelect = { updateAppSettings(it, null, null) },
                            )
                            IntervalPicker(
                                label = "Metadata Refresh Interval",
                                selected = appSettings.metadataRefreshIntervalSeconds,
                                onSelect = { updateAppSettings(null, it, null) },
                            )
                            SettingToggleRow(
                                title = "Auto-navigate to server position",
                                subtitle =
                                    "When the server has a newer reading position from another device, jump to it automatically instead of asking.",
                                checked = appSettings.autoSyncToNewerServerPosition,
                                onCheckedChange = { updateAppSettings(null, null, it) },
                            )
                            HorizontalDivider(Modifier.padding(vertical = 8.dp))
                            Text("Experimental", style = MaterialTheme.typography.titleMedium)
                            SettingToggleRow(
                                title = "Enable Experimental Settings",
                                subtitle =
                                    "Unlocks in-development options, like the readaloud highlight visibility modes.",
                                checked = appSettings.experimentalSettings,
                                onCheckedChange = updateExperimentalSettings,
                            )
                        }
                        if (loadDebugLog != null) {
                            HorizontalDivider(Modifier.padding(vertical = 8.dp))
                            Text("Debug", style = MaterialTheme.typography.titleMedium)
                            DebugLogSection(
                                loadDebugLog = loadDebugLog,
                                exportDebugLogFile = exportDebugLogFile,
                                clearDebugLog = clearDebugLog,
                                setVerboseLogging = setVerboseLogging,
                            )
                        }
                    }
                    SettingsTab.Appearance -> {
                        AppThemeSetting(displayOptions.appearance) {
                            updateDisplayOptions(displayOptions.copy(appearance = it))
                        }
                        HorizontalDivider(Modifier.padding(vertical = 8.dp))
                        Text("Display", style = MaterialTheme.typography.titleMedium)
                        UiScaleSetting(
                            options = displayOptions,
                            automaticScale = automaticUiScale,
                            update = updateDisplayOptions,
                        )
                        if (appSettings != null) {
                            HorizontalDivider(Modifier.padding(vertical = 8.dp))
                            AccentSetting(appSettings.accentColorHex, updateAccent)
                            Text("Colorfulness", style = MaterialTheme.typography.titleMedium)
                            ColorfulnessSettings(appSettings, updateLibrarySettings)
                        }
                        if (einkOptions != null) {
                            HorizontalDivider(Modifier.padding(vertical = 8.dp))
                            Text("E-Ink", style = MaterialTheme.typography.titleMedium)
                            SettingToggleRow(
                                title = "Optimize screen refresh",
                                subtitle =
                                    "Request a full-quality refresh on reader page turns and " +
                                        "clear ghosting when leaving the reader.",
                                checked = einkOptions.optimizeRefresh,
                                onCheckedChange = {
                                    updateEinkOptions(einkOptions.copy(optimizeRefresh = it))
                                },
                            )
                            SettingToggleRow(
                                title = "Book cover sleep screen",
                                subtitle =
                                    "Set the device sleep screensaver to the cover of the book " +
                                        "being read. Replaces any screensaver image configured in the " +
                                        "device settings.",
                                checked = einkOptions.coverScreensaver,
                                onCheckedChange = {
                                    updateEinkOptions(einkOptions.copy(coverScreensaver = it))
                                },
                            )
                        }
                    }
                    SettingsTab.Books -> {
                        if (appSettings != null) {
                            Text("Cover Tap Behavior", style = MaterialTheme.typography.titleMedium)
                            SettingToggleRow(
                                title = "Tap Cover to Play",
                                subtitle =
                                    if (appSettings.tapToPlayPreferredPlayer) {
                                        "Readaloud takes priority. Long press for book details."
                                    } else {
                                        "Open downloaded books directly in the preferred player."
                                    },
                                checked = appSettings.tapToPlayPreferredPlayer,
                                onCheckedChange = { updateCoverPlayback(it, null) },
                            )
                            if (appSettings.tapToPlayPreferredPlayer) {
                                Text(
                                    "When Both Available",
                                    style = MaterialTheme.typography.bodyLarge,
                                )
                                SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                                    listOf("Prefer Ebook", "Prefer Audiobook").forEachIndexed {
                                        index,
                                        title ->
                                        val audio = index == 1
                                        SegmentedButton(
                                            selected = appSettings.preferAudioOverEbook == audio,
                                            onClick = { updateCoverPlayback(null, audio) },
                                            shape = SegmentedButtonDefaults.itemShape(index, 2),
                                        ) {
                                            Text(title)
                                        }
                                    }
                                }
                            }
                            HorizontalDivider(Modifier.padding(vertical = 8.dp))
                            LiveReadingSyncSection(
                                appSettings = appSettings,
                                setEnabled = setLiveSyncEnabled,
                                loadStatus = loadLiveSyncStatus,
                            )
                        }
                    }
                    SettingsTab.Player -> {
                        SettingToggleRow(
                            title = "Keep Awake",
                            subtitle = "Keep the screen awake while reading.",
                            checked = keepAwake,
                            onCheckedChange = updateKeepAwake,
                        )
                        SettingToggleRow(
                            title = "Volume keys turn pages",
                            subtitle =
                                "Flip pages with the volume rocker while reading. The rocker " +
                                    "controls volume as usual whenever audio is playing.",
                            checked = displayOptions.volumeKeyPageTurn,
                            onCheckedChange = {
                                updateDisplayOptions(displayOptions.copy(volumeKeyPageTurn = it))
                            },
                        )
                        HorizontalDivider(Modifier.padding(vertical = 8.dp))
                        if (appSettings != null) {
                            Text("Playback", style = MaterialTheme.typography.titleMedium)
                            SettingSwitch(
                                "Automatic Rewind",
                                appSettings.automaticRewindEnabled,
                                {
                                    updateRewind(it, null, null)
                                },
                            )
                            if (appSettings.automaticRewindEnabled) {
                                RewindSlider(
                                    "After Interruption",
                                    appSettings.automaticRewindAfterInterruption,
                                ) {
                                    updateRewind(null, it, null)
                                }
                                RewindSlider(
                                    "After Long Break",
                                    appSettings.automaticRewindAfterBreak,
                                ) {
                                    updateRewind(null, null, it)
                                }
                                Text(
                                    "Pauses longer than five minutes count as long breaks.",
                                    style = MaterialTheme.typography.bodySmall,
                                )
                            }
                        }
                        HorizontalDivider(Modifier.padding(vertical = 8.dp))
                        ReaderShortcuts(readerPreferences, editReader)
                    }
                }
            }
        }
    }

    if (showSignOutConfirmation) {
        AlertDialog(
            onDismissRequest = { showSignOutConfirmation = false },
            title = { Text("Sign out of this server?") },
            text = {
                Text(
                    "The browser sign-in and any downloaded books for this server are " +
                        "removed from this device."
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        showSignOutConfirmation = false
                        signOutBrowserLogin()
                    }
                ) {
                    Text("Sign Out", color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { showSignOutConfirmation = false }) { Text("Cancel") }
            },
        )
    }
}

@Composable
private fun ReaderShortcuts(
    state: ReaderState?,
    edit: (Boolean, String, Double, String) -> Unit,
) {
    val context = LocalContext.current
    val theme = remember {
        context
            .getSharedPreferences("readerControls", Context.MODE_PRIVATE)
            .getString("themeMode", "device")
    }
    val dark = theme == "dark" || (theme == "device" && LocalAppDark.current)
    LaunchedEffect(dark) { edit(dark, "load", 0.0, "") }
    var selected by rememberSaveable { mutableStateOf<CustomizeCard?>(null) }
    Text("Customize", style = MaterialTheme.typography.titleMedium)
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val columns = (maxWidth / 150.dp).toInt().coerceIn(1, 4)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            customizeMenuItems.chunked(columns).forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { (label, icon, card) ->
                        OutlinedButton(
                            onClick = { selected = card },
                            enabled = state?.settings != null,
                            modifier = Modifier.weight(1f),
                            contentPadding = androidx.compose.foundation.layout.PaddingValues(8.dp),
                        ) {
                            Icon(icon, null, Modifier.size(18.dp))
                            Text(label, Modifier.padding(start = 6.dp))
                        }
                    }
                    repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
    }
    val persisted = state?.settings ?: return
    val card = selected ?: return
    var display by remember(persisted) { mutableStateOf(persisted) }
    var locked by remember { mutableStateOf(false) }
    var browsing by remember { mutableStateOf(false) }
    ReaderEditors(
        state =
            if (browsing)
                state.copy(playbackModes = state.playbackModes.copy(freeBrowseMode = "always"))
            else state,
        customizeCard = card,
        displaySettings = display,
        onPreview = { display = it },
        onResetDisplay = { display = persisted },
        hasAudioNarration = true,
        chromeBg = parseHexColor(state.backgroundColor) ?: MaterialTheme.colorScheme.background,
        chromeFg = parseHexColor(state.foregroundColor) ?: MaterialTheme.colorScheme.onBackground,
        coverPalette = rememberCoverBackgroundPalette(null, dark),
        isOrientationLocked = locked,
        onToggleOrientationLock = { locked = !locked },
        toggleFreeBrowse = { browsing = !browsing },
        toggleScrollingMode = {
            display = display.copy(scrollingMode = !display.scrollingMode)
            edit(dark, "updateReaderSettings", 0.0, display.toUpdateJson())
        },
        readerControl = { command, value, text -> edit(dark, command, value, text) },
        onDone = { selected = null },
    )
}

@Composable
private fun AppThemeSetting(selected: AppAppearance, choose: (AppAppearance) -> Unit) {
    Text("App Theme", style = MaterialTheme.typography.titleMedium)
    Row(
        Modifier.fillMaxWidth().selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        AppAppearance.entries.forEach { mode ->
            val icon =
                when (mode) {
                    AppAppearance.Light -> Icons.Outlined.LightMode
                    AppAppearance.Dark -> Icons.Outlined.DarkMode
                    AppAppearance.Device -> Icons.Outlined.BrightnessAuto
                }
            val active = mode == selected
            val colors = MaterialTheme.colorScheme
            Surface(
                selected = active,
                onClick = { choose(mode) },
                modifier = Modifier.weight(1f),
                shape = MaterialTheme.shapes.medium,
                color = if (active) colors.primary.copy(alpha = 0.12f) else colors.surfaceContainer,
                contentColor = colors.onSurface,
                border =
                    if (active) androidx.compose.foundation.BorderStroke(2.dp, colors.primary)
                    else null,
            ) {
                Column(
                    modifier = Modifier.padding(10.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(icon, null)
                    Text(mode.name, style = MaterialTheme.typography.labelLarge)
                }
            }
        }
    }
}

@Composable
private fun AccentSetting(hex: String, save: (String) -> Unit) {
    var draft by rememberSaveable { mutableStateOf<String?>(null) }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text("Accent Color", Modifier.weight(1f))
        TextButton(onClick = { draft = hex }) {
            Box(
                Modifier.size(20.dp)
                    .background(MaterialTheme.colorScheme.primary, MaterialTheme.shapes.small)
            )
            Text(hex, Modifier.padding(start = 8.dp))
        }
        TextButton(onClick = { save("#EB722F") }) { Text("Reset") }
    }
    draft?.let { value ->
        AlertDialog(
            onDismissRequest = { draft = null },
            title = { Text("Accent Color") },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    InlineColorPicker(value, onChange = { draft = it })
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        save(value)
                        draft = null
                    }
                ) {
                    Text("Save")
                }
            },
            dismissButton = { TextButton(onClick = { draft = null }) { Text("Cancel") } },
        )
    }
}

@Composable
private fun UiScaleSetting(
    options: DisplayOptions,
    automaticScale: Float,
    update: (DisplayOptions) -> Unit,
) {
    val isAutomatic = options.uiScale == AUTO_UI_SCALE
    val effectiveScale = if (isAutomatic) automaticScale else options.uiScale
    var preview by
        remember(options.uiScale, automaticScale) {
            mutableStateOf(effectiveScale)
        }
    Column(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("UI scale", style = MaterialTheme.typography.bodyLarge)
                Text(
                    "Sizes the app's controls and text. Auto matches standard " +
                        "tablet sizing on large screens.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            TextButton(
                onClick = { update(options.copy(uiScale = AUTO_UI_SCALE)) },
                enabled = !isAutomatic,
            ) {
                Text("Auto")
            }
        }
        SettingSlider(
            label = if (isAutomatic) "Automatic" else "Scale",
            value = preview.toDouble(),
            range = UiScale.MIN..UiScale.MAX,
            format = { "${(it * 100).roundToInt()}%" },
            onPreview = { preview = it },
            onCommit = { update(options.copy(uiScale = UiScale.quantize(it))) },
        )
    }
}

@Composable
private fun SettingToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.bodyLarge)
            Text(
                subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
private fun DebugLogSection(
    loadDebugLog: suspend () -> DebugLogState,
    exportDebugLogFile: (suspend () -> String?)?,
    clearDebugLog: (suspend () -> Unit)?,
    setVerboseLogging: (Boolean) -> Unit,
) {
    var dialogOpen by rememberSaveable { mutableStateOf(false) }
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text("Debug Log", style = MaterialTheme.typography.bodyLarge)
            Text(
                "Recent app activity, for bug reports.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        TextButton(onClick = { dialogOpen = true }) { Text("View") }
    }
    if (dialogOpen) {
        DebugLogDialog(
            onDismiss = { dialogOpen = false },
            loadDebugLog = loadDebugLog,
            exportDebugLogFile = exportDebugLogFile,
            clearDebugLog = clearDebugLog,
            setVerboseLogging = setVerboseLogging,
        )
    }
}

@Composable
private fun DebugLogDialog(
    onDismiss: () -> Unit,
    loadDebugLog: suspend () -> DebugLogState,
    exportDebugLogFile: (suspend () -> String?)?,
    clearDebugLog: (suspend () -> Unit)?,
    setVerboseLogging: (Boolean) -> Unit,
) {
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val clipboard = LocalClipboard.current
    var verbose by remember { mutableStateOf(false) }
    var messages by remember { mutableStateOf(listOf<String>()) }
    val refresh: suspend () -> Unit = {
        runCatching { loadDebugLog() }
            .getOrNull()
            ?.let {
                verbose = it.verbose
                messages = it.messages
            }
    }
    LaunchedEffect(Unit) { refresh() }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(Modifier.fillMaxSize()) {
            Column(
                Modifier.fillMaxSize().padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        "Debug Log",
                        style = MaterialTheme.typography.titleMedium,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(onClick = onDismiss) { Text("Close") }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Verbose logging", style = MaterialTheme.typography.bodyLarge)
                        Text(
                            "Includes high-volume performance diagnostics. Turn this on, " +
                                "reproduce the issue, then share the file. The list below " +
                                "shows only recent messages.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Switch(
                        checked = verbose,
                        onCheckedChange = {
                            verbose = it
                            setVerboseLogging(it)
                        },
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        "${messages.size} messages",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(
                        onClick = {
                            scope.launch {
                                clipboard.setClipEntry(
                                    ClipEntry(
                                        ClipData.newPlainText(
                                            "Debug Log",
                                            messages.joinToString("\n"),
                                        )
                                    )
                                )
                            }
                        }
                    ) {
                        Text("Copy")
                    }
                    if (exportDebugLogFile != null) {
                        TextButton(
                            onClick = {
                                scope.launch {
                                    val path = runCatching { exportDebugLogFile() }.getOrNull()
                                    if (path != null) shareDebugLogFile(context, File(path))
                                }
                            }
                        ) {
                            Text("Share File")
                        }
                    }
                    if (clearDebugLog != null) {
                        TextButton(
                            onClick = {
                                scope.launch {
                                    runCatching { clearDebugLog() }
                                    refresh()
                                }
                            }
                        ) {
                            Text("Clear")
                        }
                    }
                    TextButton(onClick = { scope.launch { refresh() } }) { Text("Refresh") }
                }
                SelectionContainer(
                    Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState())
                ) {
                    Text(
                        messages.joinToString("\n"),
                        style = MaterialTheme.typography.bodySmall,
                        fontFamily = FontFamily.Monospace,
                    )
                }
            }
        }
    }
}

private val colorModes =
    listOf(
        "full" to "Full",
        "medium" to "Medium",
        "minimal" to "Minimal",
    )

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ColorfulnessSettings(
    appSettings: AppSettings,
    updateLibrarySettings: (String?, Double?, String?) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Color Level", style = MaterialTheme.typography.bodyLarge)
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
            colorModes.forEachIndexed { index, (value, label) ->
                SegmentedButton(
                    selected = appSettings.colorMode == value,
                    onClick = {
                        if (appSettings.colorMode != value) {
                            updateLibrarySettings(value, null, null)
                        }
                    },
                    shape =
                        SegmentedButtonDefaults.itemShape(
                            index = index,
                            count = colorModes.size,
                        ),
                ) {
                    Text(label)
                }
            }
        }

        val intensityEnabled = appSettings.colorMode != "minimal"
        // The slider is local state while dragging; the setting persists on release.
        var intensity by
            remember(appSettings.colorIntensity) {
                mutableStateOf(appSettings.colorIntensity.toFloat())
            }
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                "Color Intensity",
                style = MaterialTheme.typography.bodyLarge,
                color =
                    if (intensityEnabled) {
                        Color.Unspecified
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    },
                modifier = Modifier.weight(1f),
            )
            Text(
                "${(intensity * 100).toInt()}%",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        Slider(
            value = intensity,
            onValueChange = { intensity = (it * 20).toInt() / 20f },
            onValueChangeFinished = {
                updateLibrarySettings(null, intensity.toDouble(), null)
            },
            valueRange = 0f..1f,
            enabled = intensityEnabled,
        )

        ColorfulnessPreview(appSettings.colorMode, intensity.toDouble())

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    "Tilt Covers When Not Synced",
                    style = MaterialTheme.typography.bodyLarge,
                )
                Text(
                    "In the double-cover style, an ebook and audiobook pair without a " +
                        "readaloud alignment sits slightly askew until it is synced.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Switch(
                checked = appSettings.doubleCoverAlignment != "straight",
                onCheckedChange = { tilted ->
                    updateLibrarySettings(null, null, if (tilted) "auto" else "straight")
                },
            )
        }
    }
}

@Composable
private fun ColorfulnessPreview(mode: String, intensity: Double) {
    val dark = LocalAppDark.current
    val cover = Color(0xFF6A42E0)
    val palette =
        remember(dark, mode, intensity) {
            previewCoverPalette(cover, dark, mode, intensity)
        }
    val shape = RoundedCornerShape(4.dp)
    Column(
        Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            Modifier.size(138.dp, 168.dp)
                .clip(RoundedCornerShape(13.dp))
                .background(palette.surface),
            contentAlignment = Alignment.Center,
        ) {
            Box(Modifier.offset(x = 12.dp).size(100.dp).background(Color(0xFF5028C6), shape))
            Box(
                Modifier.offset(x = (-13).dp)
                    .size(96.dp, 144.dp)
                    .shadow(3.dp, shape)
                    .background(Brush.verticalGradient(listOf(Color(0xFF8766F2), cover)), shape)
            )
            Icon(
                painterResource(R.drawable.ic_readaloud),
                contentDescription = null,
                tint = palette.ratingAccent,
                modifier = Modifier.align(Alignment.TopEnd).padding(6.dp).size(22.dp),
            )
            Box(
                Modifier.align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .height(5.dp)
                    .background(palette.ratingAccent.copy(alpha = 0.2f))
            ) {
                Box(Modifier.fillMaxWidth(0.4f).height(5.dp).background(palette.ratingAccent))
            }
        }
        Text("Book Title", style = MaterialTheme.typography.titleMedium)
    }
}

// Mirrors the interval steps offered on iOS/macOS; -1 disables the timer.
private val syncIntervalOptions =
    listOf(
        10.0,
        30.0,
        60.0,
        120.0,
        300.0,
        600.0,
        1800.0,
        3600.0,
        7200.0,
        14400.0,
        -1.0,
    )

internal fun formatSyncInterval(seconds: Double): String =
    when {
        seconds < 0 -> "Never"
        seconds < 60 -> "${seconds.toInt()} seconds"
        seconds < 3600 -> "${(seconds / 60).toInt()} minutes"
        seconds == 3600.0 -> "1 hour"
        else -> "${(seconds / 3600).toInt()} hours"
    }

@Composable
private fun IntervalPicker(
    label: String,
    selected: Double,
    onSelect: (Double) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, style = MaterialTheme.typography.bodyLarge, modifier = Modifier.weight(1f))
        Box {
            TextButton(onClick = { expanded = true }) {
                Text(formatSyncInterval(selected))
            }
            DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
                syncIntervalOptions.forEach { option ->
                    DropdownMenuItem(
                        text = { Text(formatSyncInterval(option)) },
                        trailingIcon = {
                            if (option == selected) {
                                Icon(Icons.Filled.Check, contentDescription = "Selected")
                            }
                        },
                        onClick = {
                            expanded = false
                            if (option != selected) onSelect(option)
                        },
                    )
                }
            }
        }
    }
}

internal fun connectionText(status: String, message: String?): String =
    message
        ?: when (status) {
            "connected" -> "Connected"
            "connecting" -> "Connecting"
            "disconnected" -> "Saved; not currently connected"
            "error" -> "Could not connect"
            else -> "Not configured"
        }

private fun shareDebugLogFile(context: Context, file: File) {
    val uri =
        FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            file,
        )
    val send =
        Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_STREAM, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
    context.startActivity(Intent.createChooser(send, null))
}

@Composable
private fun RewindSlider(label: String, seconds: Double, save: (Double) -> Unit) {
    var value by remember(seconds) { mutableStateOf(seconds) }
    SettingSlider(
        label = label,
        value = value,
        range = 0f..30f,
        format = { "${it.roundToInt()}s" },
        onPreview = { value = it.roundToInt().toDouble() },
        onCommit = { save(value) },
    )
}
