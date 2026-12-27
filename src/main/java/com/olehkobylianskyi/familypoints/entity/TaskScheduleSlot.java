package com.olehkobylianskyi.familypoints.entity;

import jakarta.persistence.*;
import java.time.LocalTime;

/** Recurrence-time template; does not represent a dated execution. */
@Entity
@Table(name = "task_schedule_slots", uniqueConstraints = @UniqueConstraint(
        name = "uq_task_schedule_slot_key", columnNames = {"task_definition_id", "slot_key"}))
public class TaskScheduleSlot {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "task_definition_id", nullable = false)
    private TaskDefinition taskDefinition;

    @Column(name = "slot_key", nullable = false, length = 40)
    private String slotKey;

    @Column(name = "scheduled_time")
    private LocalTime scheduledTime;

    @Column(name = "scheduled_end_time", nullable = false)
    private LocalTime scheduledEndTime;

    @Column(nullable = false)
    private boolean enabled = true;

    protected TaskScheduleSlot() {}

    public TaskScheduleSlot(TaskDefinition definition, String key, LocalTime time) {
        this(definition, key, time, defaultEnd(time));
    }

    public TaskScheduleSlot(TaskDefinition definition, String key, LocalTime startTime, LocalTime endTime) {
        if (startTime == null || endTime == null || !endTime.isAfter(startTime))
            throw new IllegalArgumentException("Invalid task schedule interval");
        this.taskDefinition = definition;
        this.slotKey = key;
        this.scheduledTime = startTime;
        this.scheduledEndTime = endTime;
    }

    private static LocalTime defaultEnd(LocalTime start) {
        if (start == null) return LocalTime.of(10, 0);
        int startMinutes = start.getHour() * 60 + start.getMinute();
        int endMinutes = Math.min(startMinutes + 60, 23 * 60 + 59);
        if (endMinutes <= startMinutes) {
            throw new IllegalArgumentException(
                    "A task starting at 23:59 cannot have a positive same-day interval"
            );
        }
        return LocalTime.of(endMinutes / 60, endMinutes % 60);
    }

    public Long getId() { return id; }
    public TaskDefinition getTaskDefinition() { return taskDefinition; }
    public String getSlotKey() { return slotKey; }
    public LocalTime getScheduledTime() { return scheduledTime; }
    public LocalTime getScheduledStartTime() { return scheduledTime; }
    public LocalTime getScheduledEndTime() { return scheduledEndTime; }
    public boolean isEnabled() { return enabled; }

    public void reschedule(LocalTime time) { reschedule(time, defaultEnd(time)); }
    public void reschedule(LocalTime startTime, LocalTime endTime) {
        if (startTime == null || endTime == null || !endTime.isAfter(startTime))
            throw new IllegalArgumentException("Invalid task schedule interval");
        this.scheduledTime = startTime;
        this.scheduledEndTime = endTime;
    }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
}
