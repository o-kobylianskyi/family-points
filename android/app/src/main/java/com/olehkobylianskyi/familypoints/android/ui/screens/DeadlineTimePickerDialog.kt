package com.olehkobylianskyi.familypoints.android.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.snapping.SnapPosition
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch
import kotlin.math.abs

private const val WHEEL_CYCLES = 3
private val WHEEL_ITEM_HEIGHT = 36.dp
private val WHEEL_HEIGHT = WHEEL_ITEM_HEIGHT * 5

@Composable
fun DeadlineTimePickerDialog(
    initialTime: String?,
    title: String,
    hoursLabel: String,
    minutesLabel: String,
    hint: String,
    clearLabel: String,
    doneLabel: String,
    onDismiss: () -> Unit,
    onClear: () -> Unit,
    onConfirm: (String) -> Unit
) {
    val parsed = initialTime
        ?.split(":")
        ?.takeIf { it.size == 2 }
    val initialHour = parsed?.getOrNull(0)?.toIntOrNull()?.takeIf { it in 0..23 } ?: 18
    val initialMinute = parsed?.getOrNull(1)?.toIntOrNull()?.takeIf { it in 0..59 } ?: 0
    var hour by remember(initialTime) { mutableIntStateOf(initialHour) }
    var minute by remember(initialTime) { mutableIntStateOf(initialMinute) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(hint, style = MaterialTheme.typography.bodySmall)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    TimeWheel(
                        label = hoursLabel,
                        itemCount = 24,
                        selectedValue = hour,
                        onValueSelected = { hour = it },
                        modifier = Modifier.weight(1f)
                    )
                    TimeWheel(
                        label = minutesLabel,
                        itemCount = 60,
                        selectedValue = minute,
                        onValueSelected = { minute = it },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        },
        confirmButton = {
            TextButton(onClick = { onConfirm("%02d:%02d".format(hour, minute)) }) {
                Text(doneLabel)
            }
        },
        dismissButton = {
            TextButton(onClick = onClear) { Text(clearLabel) }
        }
    )
}

@Composable
private fun TimeWheel(
    label: String,
    itemCount: Int,
    selectedValue: Int,
    onValueSelected: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val itemHeight = WHEEL_ITEM_HEIGHT
    val totalItems = itemCount * WHEEL_CYCLES
    val listState = rememberLazyListState(
        initialFirstVisibleItemIndex = itemCount + selectedValue - 2
    )
    val coroutineScope = rememberCoroutineScope()
    val flingBehavior = rememberSnapFlingBehavior(
        lazyListState = listState,
        snapPosition = SnapPosition.Center
    )

    LaunchedEffect(listState, itemCount) {
        snapshotFlow {
            val center = listState.layoutInfo.viewportStartOffset +
                listState.layoutInfo.viewportSize.height / 2
            val closest = listState.layoutInfo.visibleItemsInfo.minByOrNull {
                abs(it.offset + it.size / 2 - center)
            }
            listState.isScrollInProgress to closest?.index
        }
            .distinctUntilChanged()
            .collect { (scrolling, index) ->
                if (!scrolling && index != null) {
                    val value = index % itemCount
                    onValueSelected(value)
                    if (index !in itemCount until itemCount * 2) {
                        listState.scrollToItem(itemCount + value - 2)
                    }
                }
            }
    }

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            label,
            style = MaterialTheme.typography.labelMedium,
            modifier = Modifier.padding(bottom = 6.dp)
        )
        Box(contentAlignment = Alignment.Center) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(itemHeight),
                color = MaterialTheme.colorScheme.primaryContainer,
                shape = MaterialTheme.shapes.small
            ) {}
            LazyColumn(
                state = listState,
                flingBehavior = flingBehavior,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(WHEEL_HEIGHT)
            ) {
                items(totalItems) { index ->
                    val value = index % itemCount
                    val selected = value == selectedValue
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(itemHeight)
                            .clickable {
                                onValueSelected(value)
                                coroutineScope.launch {
                                    listState.animateScrollToItem(index - 2)
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "%02d".format(value),
                            color = if (selected) {
                                MaterialTheme.colorScheme.onPrimaryContainer
                            } else {
                                MaterialTheme.colorScheme.onSurfaceVariant
                            },
                            style = if (selected) {
                                MaterialTheme.typography.titleMedium
                            } else {
                                MaterialTheme.typography.bodyLarge
                            },
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        }
    }
}
