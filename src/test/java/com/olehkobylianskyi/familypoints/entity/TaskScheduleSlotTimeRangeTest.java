package com.olehkobylianskyi.familypoints.entity;

import org.junit.jupiter.api.Test;

import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TaskScheduleSlotTimeRangeTest {
    @Test
    void defaultIntervalClampsAtEndOfDayWithoutWrapping() {
        var beforeLateNight = new TaskScheduleSlot(null, "slot", LocalTime.of(22, 30));
        var lateNight = new TaskScheduleSlot(null, "late", LocalTime.of(23, 30));

        assertEquals(LocalTime.of(23, 30), beforeLateNight.getScheduledEndTime());
        assertEquals(LocalTime.of(23, 59), lateNight.getScheduledEndTime());
        assertTrue(lateNight.getScheduledEndTime().isAfter(lateNight.getScheduledTime()));
    }

    @Test
    void defaultIntervalAt2359FailsWithActionableMessage() {
        var error = assertThrows(IllegalArgumentException.class,
                () -> new TaskScheduleSlot(null, "last-minute", LocalTime.of(23, 59)));
        assertTrue(error.getMessage().contains("positive same-day interval"));
    }
}
