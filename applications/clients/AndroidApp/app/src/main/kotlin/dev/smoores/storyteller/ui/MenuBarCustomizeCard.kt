package dev.smoores.storyteller.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBackIos
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import dev.smoores.storyteller.model.MenuBarCustomization
import dev.smoores.storyteller.model.PlayerComplication
import dev.smoores.storyteller.model.SlotRef
import dev.smoores.storyteller.model.SlotRegion

// Port of Customize/MenuBarCustomizeCard.swift.
@Composable
internal fun MenuBarCustomizeCard(
    menuBar: MenuBarCustomization,
    hasAudioNarration: Boolean,
    backgroundColor: Color,
    foregroundColor: Color,
    onUpdateMenuBar: (MenuBarCustomization) -> Unit,
    onReset: () -> Unit,
    onDone: () -> Unit,
) {
    val selectedSlot = remember { mutableStateOf<SlotRef?>(null) }
    val display =
        PlayerDisplayModel.sample.copy(
            hasAudioNarration = hasAudioNarration,
            sleepTimerRemaining = null,
            sleepTimerEndOfChapter = false,
        )
    val dimmed = foregroundColor.copy(alpha = 0.4f)
    val slots = menuBar.slots.filter { it != PlayerComplication.NONE }

    CustomizeCardContainer(title = "Menu Bar", onDone = onDone, onReset = onReset) {
        Column(Modifier.fillMaxSize()) {
            MenuBarPreviewFrame(
                backgroundColor = backgroundColor,
                foregroundColor = foregroundColor,
                modifier = Modifier.fillMaxWidth().height(150.dp).padding(top = 4.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier =
                        Modifier.fillMaxWidth()
                            .heightIn(min = 52.dp)
                            .background(backgroundColor)
                            .padding(top = 10.dp),
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.size(48.dp),
                    ) {
                        Icon(
                            Icons.AutoMirrored.Filled.ArrowBackIos,
                            contentDescription = null,
                            tint = dimmed,
                            modifier = Modifier.size(24.dp),
                        )
                    }
                    ComplicationOverflowRow(
                        slots = slots + PlayerComplication.NONE,
                        display = display,
                        actions = PlayerActions.noop,
                        isOrientationLocked = false,
                        contentColor = foregroundColor,
                        modifier = Modifier.weight(1f),
                        editSlot = { selectedSlot.value = SlotRef(SlotRegion.MENU_BAR, it) },
                    )
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.size(48.dp),
                    ) {
                        Icon(
                            Icons.Filled.Tune,
                            contentDescription = null,
                            tint = dimmed,
                            modifier = Modifier.size(24.dp),
                        )
                    }
                }
            }
            Text(
                "Tap + to add a complication. When the bar fills up, open … to add more.",
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }

    val editingSlot = selectedSlot.value
    if (editingSlot != null) {
        ComplicationPickerSheet(
            slot = editingSlot,
            current = slots.getOrElse(editingSlot.index) { PlayerComplication.NONE },
            display = display,
            hasAudioNarration = hasAudioNarration,
            onSelect = { ref, complication ->
                onUpdateMenuBar(menuBar.withSlot(ref, complication))
            },
            onDismiss = { selectedSlot.value = null },
        )
    }
}

internal fun MenuBarCustomization.withSlot(
    ref: SlotRef,
    complication: PlayerComplication,
): MenuBarCustomization {
    if (ref.region != SlotRegion.MENU_BAR) return this
    val updated = slots.filter { it != PlayerComplication.NONE }.toMutableList()
    if (ref.index == updated.size) updated.add(PlayerComplication.NONE)
    if (ref.index !in updated.indices) return this
    updated[ref.index] = complication
    return copy(slots = updated.filter { it != PlayerComplication.NONE })
}
