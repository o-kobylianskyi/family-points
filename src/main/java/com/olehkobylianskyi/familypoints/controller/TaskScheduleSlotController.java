package com.olehkobylianskyi.familypoints.controller;

import com.olehkobylianskyi.familypoints.entity.TaskScheduleSlot;
import com.olehkobylianskyi.familypoints.entity.TaskAuditEventType;
import com.olehkobylianskyi.familypoints.repository.TaskScheduleSlotRepository;
import com.olehkobylianskyi.familypoints.service.TaskAuthorizationService;
import com.olehkobylianskyi.familypoints.service.TaskAuditService;
import com.olehkobylianskyi.familypoints.service.TaskService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalTime;
import java.util.List;

/** Slot definitions only; no rewards or dated instances are created here. */
@RestController
@RequestMapping("/workspaces/{workspaceId}/tasks/definitions/{definitionId}/schedule-slots")
public class TaskScheduleSlotController {
    private final TaskService tasks;
    private final TaskScheduleSlotRepository slots;
    private final TaskAuthorizationService authorization;
    private final TaskAuditService audit;
    private final com.olehkobylianskyi.familypoints.service.WorkspaceEpochTransactionGuard epochGuard;

    public TaskScheduleSlotController(TaskService tasks, TaskScheduleSlotRepository slots,
                                      TaskAuthorizationService authorization, TaskAuditService audit,
                                      com.olehkobylianskyi.familypoints.service.WorkspaceEpochTransactionGuard epochGuard) {
        this.tasks = tasks;
        this.slots = slots;
        this.authorization = authorization;
        this.audit = audit;
        this.epochGuard = epochGuard;
    }

    public record SlotRequest(
            @NotBlank @Pattern(regexp = "[a-zA-Z0-9_-]{1,40}") String slotKey,
            LocalTime scheduledTime,
            LocalTime startTime,
            LocalTime endTime) {
        public SlotRequest(String slotKey, LocalTime scheduledTime) {
            this(slotKey, scheduledTime, null, null);
        }
        LocalTime effectiveStart() { return startTime != null ? startTime : scheduledTime; }
        LocalTime effectiveEnd() { return endTime != null ? endTime : defaultEndTime(effectiveStart()); }
    }

    public record SlotResponse(Long id, String slotKey, LocalTime scheduledTime,
                               LocalTime startTime, LocalTime endTime, boolean enabled) {
        public static SlotResponse from(TaskScheduleSlot slot) {
            return new SlotResponse(slot.getId(), slot.getSlotKey(), slot.getScheduledStartTime(),
                    slot.getScheduledStartTime(), slot.getScheduledEndTime(), slot.isEnabled());
        }
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<SlotResponse> list(@PathVariable Long workspaceId, @PathVariable Long definitionId) {
        var definition = tasks.getDefinition(workspaceId, definitionId);
        authorization.requireRead(definition);
        return slots.findByTaskDefinitionIdOrderByScheduledTimeAscSlotKeyAsc(definitionId)
                .stream().map(SlotResponse::from).toList();
    }

    @PostMapping
    @Transactional
    public SlotResponse create(@PathVariable Long workspaceId, @PathVariable Long definitionId,
                               @Valid @RequestBody SlotRequest input) {
        epochGuard.requireCurrentRequestEpoch(workspaceId);
        var definition = tasks.getDefinition(workspaceId, definitionId);
        authorization.requireManage(definition);
        if ("default".equals(input.slotKey())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Reserved schedule slot key");
        }
        var startTime = input.effectiveStart();
        var endTime = input.effectiveEnd();
        if (startTime == null || endTime == null || !endTime.isAfter(startTime)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Slot end must be after start");
        }
        var slot = slots.save(new TaskScheduleSlot(definition, input.slotKey(), startTime, endTime));
        audit.recordUserEvent(definition, null, TaskAuditEventType.DEFINITION_UPDATED,
                authorization.currentMember(), null, null, null, null,
                "Schedule slot created: " + slot.getSlotKey() + " " + slot.getScheduledStartTime() + "-" + slot.getScheduledEndTime());
        return SlotResponse.from(slot);
    }

    public record SlotUpdateRequest(LocalTime scheduledTime, LocalTime startTime, LocalTime endTime, boolean enabled) {
        public SlotUpdateRequest(LocalTime scheduledTime, boolean enabled) {
            this(scheduledTime, null, null, enabled);
        }
        LocalTime effectiveStart() { return startTime != null ? startTime : scheduledTime; }
        LocalTime effectiveEnd() { return endTime != null ? endTime : defaultEndTime(effectiveStart()); }
    }

    @PutMapping("/{slotId}")
    @Transactional
    public SlotResponse update(@PathVariable Long workspaceId, @PathVariable Long definitionId,
                               @PathVariable Long slotId, @RequestBody SlotUpdateRequest input) {
        epochGuard.requireCurrentRequestEpoch(workspaceId);
        var definition = tasks.getDefinition(workspaceId, definitionId);
        authorization.requireManage(definition);
        var slot = slots.findByIdAndTaskDefinitionId(slotId, definitionId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Schedule slot not found"));
        // Keep identity stable: completed/missed historical instances retain their own dueTime snapshot.
        var oldStart = slot.getScheduledStartTime();
        var oldEnd = slot.getScheduledEndTime();
        var oldEnabled = slot.isEnabled();
        var startTime = input.effectiveStart();
        var endTime = input.effectiveEnd();
        if (startTime == null || endTime == null || !endTime.isAfter(startTime)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Slot end must be after start");
        }
        slot.reschedule(startTime, endTime);
        slot.setEnabled(input.enabled());
        var saved = slots.save(slot);
        if (!java.util.Objects.equals(oldStart, saved.getScheduledStartTime()) || !java.util.Objects.equals(oldEnd, saved.getScheduledEndTime()) || oldEnabled != saved.isEnabled()) {
            audit.recordUserEvent(definition, null, TaskAuditEventType.DEFINITION_UPDATED,
                    authorization.currentMember(), null, null, null, null,
                    "Schedule slot " + slot.getSlotKey() + ": " + oldStart + "-" + oldEnd + " -> "
                            + saved.getScheduledStartTime() + "-" + saved.getScheduledEndTime()
                            + ", enabled " + oldEnabled + " -> " + saved.isEnabled());
        }
        return SlotResponse.from(saved);
    }

    private static LocalTime defaultEndTime(LocalTime startTime) {
        if (startTime == null) return null;
        int startMinute = startTime.getHour() * 60 + startTime.getMinute();
        int endMinute = Math.min(startMinute + 60, 23 * 60 + 59);
        return LocalTime.of(endMinute / 60, endMinute % 60);
    }

    @PatchMapping("/{slotId}/enabled")
    @Transactional
    public SlotResponse setEnabled(@PathVariable Long workspaceId, @PathVariable Long definitionId,
                                   @PathVariable Long slotId, @RequestParam boolean enabled) {
        epochGuard.requireCurrentRequestEpoch(workspaceId);
        var definition = tasks.getDefinition(workspaceId, definitionId);
        authorization.requireManage(definition);
        var slot = slots.findByIdAndTaskDefinitionId(slotId, definitionId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Schedule slot not found"));
        boolean previous = slot.isEnabled();
        slot.setEnabled(enabled);
        var saved = slots.save(slot);
        if (previous != enabled) {
            audit.recordUserEvent(definition, null, TaskAuditEventType.DEFINITION_UPDATED,
                    authorization.currentMember(), null, null, null, null,
                    "Schedule slot " + slot.getSlotKey() + " enabled " + previous + " -> " + enabled);
        }
        return SlotResponse.from(saved);
    }
}
