package com.olehkobylianskyi.familypoints.android.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CardGiftcard
import androidx.compose.material.icons.outlined.Checklist
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.olehkobylianskyi.familypoints.android.i18n.AppLanguage
import com.olehkobylianskyi.familypoints.android.ui.components.FpCard
import java.time.LocalDate
import java.time.LocalTime

/** UI projection only, populated from an authorized server DTO in a future integration. */
enum class AgendaEventType { TASK, REWARD_WINDOW }
enum class AgendaEventStatus { PLANNED, COMPLETED, MISSED, UPCOMING, OPEN, UNAVAILABLE, CLOSED }

data class AgendaEventUi(
    val identity: String,
    val day: LocalDate,
    val type: AgendaEventType,
    val title: String,
    val startsAt: LocalTime?,
    val endsAt: LocalTime? = null,
    val status: AgendaEventStatus = AgendaEventStatus.PLANNED,
    val subtitle: String? = null,
    val participantLabels: List<String> = emptyList(),
    val taskDefinitionId: Long? = null,
    val slotKey: String? = null
)

private fun translated(language: AppLanguage, uk: String, de: String, en: String, ru: String) =
    when (language) {
        AppLanguage.UK -> uk
        AppLanguage.DE -> de
        AppLanguage.EN -> en
        AppLanguage.RU -> ru
    }

@Composable
fun AgendaTimeline(
    language: AppLanguage,
    events: List<AgendaEventUi>,
    modifier: Modifier = Modifier,
    onOpenTask: (AgendaEventUi) -> Unit = {}
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(10.dp)) {
        events.sortedWith(compareBy<AgendaEventUi> { it.startsAt }.thenBy { it.identity }).forEach { event ->
            FpCard(modifier = Modifier.fillMaxWidth().clickable(
                enabled = event.type == AgendaEventType.TASK && event.taskDefinitionId != null
            ) { onOpenTask(event) }) {
                Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = when (event.type) {
                            AgendaEventType.TASK -> event.startsAt?.toString()?.let { translated(language, "До $it", "Bis $it", "Due $it", "До $it") } ?: "—"
                            AgendaEventType.REWARD_WINDOW -> listOfNotNull(event.startsAt, event.endsAt).joinToString("–")
                        },
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                        Box(Modifier.size(8.dp).background(
                            if (event.type == AgendaEventType.TASK) MaterialTheme.colorScheme.primary
                            else MaterialTheme.colorScheme.tertiary, CircleShape))
                        Icon(
                        imageVector = if (event.type == AgendaEventType.TASK) Icons.Outlined.Checklist else Icons.Outlined.CardGiftcard,
                        contentDescription = if (event.type == AgendaEventType.TASK)
                            translated(language, "Завдання", "Aufgabe", "Task", "Задача")
                        else translated(language, "Винагорода", "Belohnung", "Reward", "Награда"),
                        tint = MaterialTheme.colorScheme.secondary
                        )
                    }
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(event.title, style = MaterialTheme.typography.titleSmall)
                        Text(statusText(event.status, language),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                        event.subtitle?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                        if (event.participantLabels.isNotEmpty()) {
                            Text(event.participantLabels.joinToString(" · "),
                                style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }
            }
        }
    }
}

private fun statusText(s: AgendaEventStatus, l: AppLanguage): String = when (s) {
    AgendaEventStatus.PLANNED -> translated(l, "Заплановано", "Geplant", "Planned", "Запланировано")
    AgendaEventStatus.COMPLETED -> translated(l, "Виконано", "Erledigt", "Completed", "Выполнено")
    AgendaEventStatus.MISSED -> translated(l, "Пропущено", "Verpasst", "Missed", "Пропущено")
    AgendaEventStatus.UPCOMING -> translated(l, "Незабаром", "Demnächst", "Upcoming", "Скоро")
    AgendaEventStatus.OPEN -> translated(l, "Відкрито", "Verfügbar", "Open", "Открыто")
    AgendaEventStatus.UNAVAILABLE -> translated(l, "Умови не виконано", "Bedingungen fehlen", "Requirements unmet", "Условия не выполнены")
    AgendaEventStatus.CLOSED -> translated(l, "Закрито", "Geschlossen", "Closed", "Закрыто")
}


private data class CalendarHourSegment(
    val start: Int,
    val end: Int,
    val events: List<AgendaEventUi>?
) {
    val key: String get() = "$start-$end"
}

/** Day timeline matching the Web calendar: select an hour, then add a task at that date/time. */
@Composable
fun CalendarHourTimeline(
    language: AppLanguage,
    date: LocalDate,
    events: List<AgendaEventUi>,
    canCreateTasks: Boolean,
    onOpenTask: (AgendaEventUi) -> Unit,
    onCreateTaskAt: (String, String) -> Unit
) {
    var selectedHour by remember(date) { mutableStateOf<Int?>(null) }
    var expandedGaps by remember(date) { mutableStateOf<Set<String>>(emptySet()) }
    var actionMenuHour by remember(date) { mutableStateOf<Int?>(null) }

    val byHour = remember(events) {
        events.filter { it.startsAt != null }.groupBy { it.startsAt!!.hour }
    }
    val segments = remember(byHour) {
        buildList {
            var hour = 0
            while (hour < 24) {
                val hourlyEvents = byHour[hour]
                if (!hourlyEvents.isNullOrEmpty()) {
                    add(CalendarHourSegment(hour, hour, hourlyEvents))
                    hour++
                } else {
                    val start = hour
                    while (hour < 24 && byHour[hour].isNullOrEmpty()) hour++
                    add(CalendarHourSegment(start, hour - 1, null))
                }
            }
        }
    }
    val gaps = segments.filter { it.events == null }
    val allGapsExpanded = gaps.isNotEmpty() && gaps.all { it.key in expandedGaps }

    Column(verticalArrangement = Arrangement.spacedBy(2.dp), modifier = Modifier.fillMaxWidth()) {
        if (gaps.isNotEmpty()) {
            TextButton(
                onClick = {
                    expandedGaps = if (allGapsExpanded) emptySet() else gaps.map { it.key }.toSet()
                },
                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 2.dp)
            ) {
                Text(
                    if (allGapsExpanded)
                        translated(language, "Згорнути порожні години", "Leere Stunden einklappen", "Collapse empty hours", "Свернуть пустые часы")
                    else
                        translated(language, "Розгорнути всі години", "Alle Stunden ausklappen", "Expand all hours", "Развернуть все часы")
                )
            }
        }

        segments.forEach { segment ->
            if (segment.events != null) {
                CalendarHourRow(
                    language = language,
                    date = date,
                    hour = segment.start,
                    events = segment.events,
                    selected = selectedHour == segment.start,
                    canCreateTasks = canCreateTasks,
                    menuOpen = actionMenuHour == segment.start,
                    gapKey = null,
                    showCollapseControl = false,
                    onSelect = { selectedHour = segment.start; actionMenuHour = null },
                    onToggleGap = {},
                    onToggleMenu = {
                        selectedHour = segment.start
                        actionMenuHour = if (actionMenuHour == segment.start) null else segment.start
                    },
                    onCloseMenu = { actionMenuHour = null },
                    onOpenTask = onOpenTask,
                    onCreateTaskAt = onCreateTaskAt
                )
                HorizontalDivider()
            } else if (segment.key in expandedGaps) {
                for (hour in segment.start..segment.end) {
                    CalendarHourRow(
                        language = language,
                        date = date,
                        hour = hour,
                        events = emptyList(),
                        selected = selectedHour == hour,
                        canCreateTasks = canCreateTasks,
                        menuOpen = actionMenuHour == hour,
                        gapKey = segment.key,
                        showCollapseControl = hour == segment.start,
                        onSelect = { selectedHour = hour; actionMenuHour = null },
                        onToggleGap = { expandedGaps = expandedGaps - segment.key },
                        onToggleMenu = {
                            selectedHour = hour
                            actionMenuHour = if (actionMenuHour == hour) null else hour
                        },
                        onCloseMenu = { actionMenuHour = null },
                        onOpenTask = onOpenTask,
                        onCreateTaskAt = onCreateTaskAt
                    )
                    HorizontalDivider()
                }
            } else {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(modifier = Modifier.width(64.dp).height(28.dp)) {
                        TextButton(
                            onClick = { expandedGaps = expandedGaps + segment.key },
                            modifier = Modifier.align(Alignment.CenterStart).width(28.dp),
                            contentPadding = PaddingValues(0.dp)
                        ) { Text("＋") }
                    }
                    HorizontalDivider(modifier = Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun CalendarHourRow(
    language: AppLanguage,
    date: LocalDate,
    hour: Int,
    events: List<AgendaEventUi>,
    selected: Boolean,
    canCreateTasks: Boolean,
    menuOpen: Boolean,
    gapKey: String?,
    showCollapseControl: Boolean,
    onSelect: () -> Unit,
    onToggleGap: () -> Unit,
    onToggleMenu: () -> Unit,
    onCloseMenu: () -> Unit,
    onOpenTask: (AgendaEventUi) -> Unit,
    onCreateTaskAt: (String, String) -> Unit
) {
    val hourLabel = hour.toString().padStart(2, '0') + ":00"
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                if (selected) MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.35f)
                else MaterialTheme.colorScheme.surface,
                RoundedCornerShape(10.dp)
            )
            .clickable(onClick = onSelect)
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.Top
    ) {
        Box(modifier = Modifier.width(64.dp).height(40.dp)) {
            if (showCollapseControl) {
                TextButton(
                    onClick = onToggleGap,
                    modifier = Modifier.align(Alignment.TopStart).width(26.dp),
                    contentPadding = PaddingValues(0.dp)
                ) { Text("−") }
            }
            TextButton(
                onClick = onSelect,
                modifier = Modifier.align(Alignment.TopStart)
                    .padding(start = if (gapKey != null) 28.dp else 0.dp),
                contentPadding = PaddingValues(horizontal = 4.dp, vertical = 8.dp)
            ) { Text(hourLabel, color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant) }
        }
        Box(modifier = Modifier.weight(1f).padding(start = 2.dp)) {
            Column(
                modifier = Modifier.fillMaxWidth()
                    .padding(end = if (selected && canCreateTasks) 46.dp else 0.dp)
                    .padding(vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                if (events.isNotEmpty()) AgendaTimeline(language, events, onOpenTask = onOpenTask)
                else HorizontalDivider(modifier = Modifier.padding(top = 14.dp))
            }
            if (selected && canCreateTasks) {
                Box(modifier = Modifier.align(Alignment.TopEnd)) {
                    Button(
                        onClick = onToggleMenu,
                        modifier = Modifier.width(38.dp).height(38.dp),
                        shape = CircleShape,
                        contentPadding = PaddingValues(0.dp)
                    ) { Text("＋", style = MaterialTheme.typography.titleLarge) }
                    DropdownMenu(expanded = menuOpen, onDismissRequest = onCloseMenu) {
                        DropdownMenuItem(
                            text = { Text(translated(language, "Завдання", "Aufgabe", "Task", "Задание")) },
                            onClick = {
                                onCloseMenu()
                                onCreateTaskAt(date.toString(), hourLabel)
                            }
                        )
                        DropdownMenuItem(
                            text = {
                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(translated(language, "Подію", "Ereignis", "Event", "Событие"))
                                    Text(
                                        translated(
                                            language,
                                            "Створення подій стане доступне після підключення API календарних подій",
                                            "Ereignisse sind nach Anbindung der Kalender-API verfügbar",
                                            "Events will be available after the calendar events API is connected",
                                            "Создание событий станет доступно после подключения API календарных событий"
                                        ),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            },
                            enabled = false,
                            onClick = {}
                        )
                    }
                }
            }
        }
    }
}
