package com.olehkobylianskyi.familypoints.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

/** Calendar task time is an interval; dueAt/deadlineTime is a separate optional deadline. */
public record CalendarEventResponse(
        String kind, String key, LocalDate date, String title, String status,
        Long memberId, Long taskDefinitionId, Long instanceId, Long rewardId,
        LocalTime scheduledTime, LocalTime scheduledEndTime, LocalTime deadlineTime,
        Instant dueAt, Instant startsAt, Instant endsAt,
        boolean scheduleOpenNow
) {}
