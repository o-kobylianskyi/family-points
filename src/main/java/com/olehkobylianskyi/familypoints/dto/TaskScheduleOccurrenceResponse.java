package com.olehkobylianskyi.familypoints.dto;

import com.olehkobylianskyi.familypoints.entity.TaskDefinition;
import com.olehkobylianskyi.familypoints.entity.TaskInstance;
import java.time.LocalDate;
import java.time.LocalTime;

/**
 * Read-only calendar projection. A null instanceId means that no database
 * record exists yet; it must not be treated as a completed/claimable instance.
 */
public record TaskScheduleOccurrenceResponse(
        String occurrenceKey,
        Long taskDefinitionId,
        Long instanceId,
        Long memberId,
        LocalDate scheduledDate,
        LocalTime scheduledTime,
        String title,
        String status,
        Integer rewardAmount,
        Integer rewardReputationAmount,
        LocalTime scheduledEndTime,
        LocalTime deadlineTime
) {
    public static TaskScheduleOccurrenceResponse planned(TaskDefinition definition, Long memberId, LocalDate date) {
        return plannedSlot(definition, memberId, date, "default",
                definition.getScheduledStartTime(), definition.getScheduledEndTime(), definition.getDueTime());
    }

    public static TaskScheduleOccurrenceResponse plannedSlot(TaskDefinition definition, Long memberId, LocalDate date,
                                                               String slotKey, LocalTime startTime, LocalTime endTime,
                                                               LocalTime deadlineTime) {
        return new TaskScheduleOccurrenceResponse(
                definition.getId() + ":" + date + ":" + slotKey,
                definition.getId(), null, memberId, date, startTime,
                definition.getTitle(), "PLANNED", definition.getRewardAmount(),
                definition.getRewardReputationAmount(), endTime, deadlineTime);
    }

    public static TaskScheduleOccurrenceResponse existing(TaskInstance instance) {
        return new TaskScheduleOccurrenceResponse(
                instance.getTaskDefinition().getId() + ":" + instance.getScheduledDate() + ":" + instance.getSlotKey(),
                instance.getTaskDefinition().getId(), instance.getId(), instance.getMember().getId(),
                instance.getScheduledDate(), instance.getScheduledStartTime(),
                instance.getTitle(), instance.getStatus().name(),
                instance.getRewardAmount(), instance.getRewardReputationAmount(),
                instance.getScheduledEndTime(), instance.getDueTime());
    }
}
