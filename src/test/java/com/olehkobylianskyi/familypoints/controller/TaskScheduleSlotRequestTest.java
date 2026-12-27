package com.olehkobylianskyi.familypoints.controller;

import org.junit.jupiter.api.Test;

import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertEquals;

class TaskScheduleSlotRequestTest {
    @Test
    void createAndUpdateLegacyRequestsClampEveningIntervalsBeforeMidnight() {
        var create = new TaskScheduleSlotController.SlotRequest("late", LocalTime.of(23, 30));
        var update = new TaskScheduleSlotController.SlotUpdateRequest(LocalTime.of(23, 30), true);

        assertEquals(LocalTime.of(23, 59), create.effectiveEnd());
        assertEquals(LocalTime.of(23, 59), update.effectiveEnd());
    }

    @Test
    void legacyRequestsKeepAFullHourWhenItFits() {
        var create = new TaskScheduleSlotController.SlotRequest("evening", LocalTime.of(22, 30));
        var update = new TaskScheduleSlotController.SlotUpdateRequest(LocalTime.of(22, 30), true);

        assertEquals(LocalTime.of(23, 30), create.effectiveEnd());
        assertEquals(LocalTime.of(23, 30), update.effectiveEnd());
    }
}
