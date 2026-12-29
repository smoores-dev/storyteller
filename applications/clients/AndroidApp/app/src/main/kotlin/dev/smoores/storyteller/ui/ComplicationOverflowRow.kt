package dev.smoores.storyteller.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.MoreHoriz
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.layout.SubcomposeLayout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import dev.smoores.storyteller.model.PlayerComplication

@Composable
internal fun ComplicationOverflowRow(
    slots: List<PlayerComplication>,
    display: PlayerDisplayModel,
    actions: PlayerActions,
    isOrientationLocked: Boolean,
    contentColor: Color,
    modifier: Modifier = Modifier,
    editSlot: ((Int) -> Unit)? = null,
) {
    SubcomposeLayout(modifier) { constraints ->
        val height = 48.dp.roundToPx()
        val available = constraints.maxWidth
        val controls = mutableListOf<Placeable>()
        var width = 0
        for ((index, complication) in slots.withIndex()) {
            val control =
                subcompose(index) {
                        Box(contentAlignment = Alignment.Center) {
                            Box(
                                if (editSlot == null) Modifier else Modifier.clearAndSetSemantics {}
                            ) {
                                PlayerComplicationView(
                                    complication = complication,
                                    display = display,
                                    actions = actions,
                                    style = ComplicationStyle.MenuBar(contentColor),
                                    isOrientationLocked = isOrientationLocked,
                                    contentColor = contentColor,
                                )
                            }
                            if (editSlot != null) {
                                Box(
                                    Modifier.matchParentSize()
                                        .clickable { editSlot(index) }
                                        .semantics { contentDescription = complication.editorLabel }
                                        .padding(2.dp)
                                        .slotOutline(contentColor)
                                )
                            }
                        }
                    }
                    .single()
                    .measure(
                        Constraints(
                            minWidth = 44.dp.roundToPx(),
                            minHeight = height,
                            maxHeight = height,
                        )
                    )
            if (width + control.width > available) break
            controls.add(control)
            width += control.width
        }
        if (controls.size < slots.size) {
            while (controls.isNotEmpty() && width + height > available) {
                width -= controls.removeAt(controls.lastIndex).width
            }
        }
        val visibleCount = controls.size
        val overflow =
            if (visibleCount < slots.size) {
                subcompose("overflow") {
                        OverflowControls(
                            slots,
                            visibleCount,
                            display,
                            actions,
                            isOrientationLocked,
                            contentColor,
                            editSlot,
                        )
                    }
                    .single()
                    .measure(Constraints.fixed(height, height))
            } else null
        val used = width + (overflow?.width ?: 0)
        layout(available, height) {
            var x = (available - used).coerceAtLeast(0)
            controls.forEach { control ->
                control.placeRelative(x, (height - control.height) / 2)
                x += control.width
            }
            overflow?.placeRelative(x, 0)
        }
    }
}

private fun Modifier.slotOutline(color: Color) = drawBehind {
    drawRoundRect(
        color = color.copy(alpha = 0.45f),
        cornerRadius = CornerRadius(8.dp.toPx()),
        style =
            Stroke(
                width = 1.dp.toPx(),
                pathEffect = PathEffect.dashPathEffect(floatArrayOf(4.dp.toPx(), 3.dp.toPx())),
            ),
    )
}

private val PlayerComplication.editorLabel: String
    get() = if (this == PlayerComplication.NONE) "Add Complication" else displayName

@Composable
private fun OverflowControls(
    slots: List<PlayerComplication>,
    firstHidden: Int,
    display: PlayerDisplayModel,
    actions: PlayerActions,
    isOrientationLocked: Boolean,
    contentColor: Color,
    editSlot: ((Int) -> Unit)?,
) {
    var expanded by remember { mutableStateOf(false) }
    fun open(action: () -> Unit) {
        expanded = false
        action()
    }
    val overflowActions =
        actions.copy(
            onOpenChapters = { open(actions.onOpenChapters) },
            onOpenBookmarks = { open(actions.onOpenBookmarks) },
            onOpenReadingTimeline = { open(actions.onOpenReadingTimeline) },
            onOpenImageGallery = { open(actions.onOpenImageGallery) },
            onOpenSearch = { open(actions.onOpenSearch) },
            onOpenTextSettings = { open(actions.onOpenTextSettings) },
            onOpenSleepTimer = { open(actions.onOpenSleepTimer) },
            onOpenVolume = { open(actions.onOpenVolume) },
        )
    Box {
        IconButton(onClick = { expanded = !expanded }, modifier = Modifier.size(48.dp)) {
            Icon(
                Icons.Default.MoreHoriz,
                contentDescription = "More reader controls",
                tint = contentColor,
            )
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            Column(
                Modifier.width(260.dp).padding(horizontal = 12.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                for (index in firstHidden until slots.size) {
                    val complication = slots[index]
                    if (editSlot != null && complication == PlayerComplication.NONE) {
                        Box(
                            Modifier.fillMaxWidth()
                                .height(48.dp)
                                .clickable { open { editSlot(index) } }
                                .padding(2.dp)
                                .slotOutline(MaterialTheme.colorScheme.onSurface),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                Icons.Filled.Add,
                                contentDescription = complication.editorLabel,
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                        continue
                    }
                    Box {
                        Row(
                            modifier =
                                if (editSlot == null) Modifier
                                else Modifier.clearAndSetSemantics {},
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(complication.displayName, modifier = Modifier.weight(1f))
                            PlayerComplicationView(
                                complication = complication,
                                display = display,
                                actions = overflowActions,
                                style =
                                    ComplicationStyle.MenuBar(MaterialTheme.colorScheme.onSurface),
                                isOrientationLocked = isOrientationLocked,
                                contentColor = MaterialTheme.colorScheme.onSurface,
                            )
                        }
                        if (editSlot != null) {
                            Box(
                                Modifier.matchParentSize()
                                    .clickable { open { editSlot(index) } }
                                    .semantics { contentDescription = complication.editorLabel }
                            )
                        }
                    }
                }
            }
        }
    }
}
