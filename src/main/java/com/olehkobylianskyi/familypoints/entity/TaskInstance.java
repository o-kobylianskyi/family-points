package com.olehkobylianskyi.familypoints.entity;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(
        name = "task_instances",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_task_instance_definition_member_date_slot",
                        columnNames = {
                                "task_definition_id",
                                "member_id",
                                "scheduled_date",
                                "slot_key"
                        }
                )
        }
)
public class TaskInstance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "task_definition_id", nullable = false)
    private TaskDefinition taskDefinition;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "member_id", nullable = false)
    private WorkspaceMember member;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "original_assigned_member_id")
    private WorkspaceMember originalAssignedMember;

    private LocalDateTime claimedAt;

    @Column(nullable = false)
    private LocalDate scheduledDate;

    @Column(name = "slot_key", nullable = false, length = 40)
    private String slotKey = "default";

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 1000)
    private String description;

    @Column(nullable = false)
    private boolean mandatory;

    private LocalTime dueTime;

    @Column(name = "scheduled_start_time", nullable = false)
    private LocalTime scheduledStartTime;

    @Column(name = "scheduled_end_time", nullable = false)
    private LocalTime scheduledEndTime;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reward_point_type_id")
    private PointType rewardPointType;

    private Integer rewardAmount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "penalty_point_type_id")
    private PointType penaltyPointType;

    private Integer penaltyAmount;

    @Column(name = "reward_reputation_amount")
    private Integer rewardReputationAmount;

    @Column(name = "penalty_reputation_amount")
    private Integer penaltyReputationAmount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private TaskInstanceStatus status;

    private LocalDateTime startedAt;

    private LocalDateTime completedAt;

    /*
     * EXCUSED
     */
    @Enumerated(EnumType.STRING)
    @Column(length = 30)
    private TaskExcuseReason excuseReason;

    @Column(length = 500)
    private String excuseComment;

    /*
     * Захист від повторного reward/penalty.
     */
    @Column(nullable = false)
    private boolean rewardProcessed;

    @Column(nullable = false)
    private boolean penaltyProcessed;

    protected TaskInstance() {
    }

    public TaskInstance(
            TaskDefinition taskDefinition,
            WorkspaceMember member,
            LocalDate scheduledDate
    ) {
        this.taskDefinition = taskDefinition;
        this.member = member;
        this.originalAssignedMember = taskDefinition.getAssignedMember();
        this.scheduledDate = scheduledDate;

        this.title = taskDefinition.getTitle();
        this.description = taskDefinition.getDescription();
        this.mandatory = taskDefinition.isMandatory();
        this.dueTime = taskDefinition.getDueTime();
        this.scheduledStartTime = taskDefinition.getScheduledStartTime();
        this.scheduledEndTime = taskDefinition.getScheduledEndTime();

        this.rewardPointType =
                taskDefinition.getRewardPointType();

        this.rewardAmount =
                taskDefinition.getRewardAmount();

        this.penaltyPointType =
                taskDefinition.getPenaltyPointType();

        this.penaltyAmount =
                taskDefinition.getPenaltyAmount();

        this.rewardReputationAmount =
                taskDefinition.getRewardReputationAmount();

        this.penaltyReputationAmount =
                taskDefinition.getPenaltyReputationAmount();

        this.status = TaskInstanceStatus.PENDING;

        this.rewardProcessed = false;
        this.penaltyProcessed = false;
    }

    public String getSlotKey() { return slotKey; }

    public TaskInstance withSlot(String slotKey, LocalTime slotTime) {
        if (slotTime == null) {
            if (slotKey == null || !slotKey.matches("[a-zA-Z0-9_-]{1,40}")) throw new IllegalArgumentException("Invalid slot key");
            this.slotKey = slotKey;
            return this;
        }
        LocalTime end = slotTime.plusMinutes(60);
        if (end != null && !end.isBefore(slotTime)) return withSlot(slotKey, slotTime, end);
        return withSlot(slotKey, slotTime, LocalTime.MAX);
    }

    public TaskInstance withSlot(String slotKey, LocalTime startTime, LocalTime endTime) {
        if (slotKey == null || !slotKey.matches("[a-zA-Z0-9_-]{1,40}")) throw new IllegalArgumentException("Invalid slot key");
        if (startTime == null || endTime == null || !endTime.isAfter(startTime)) throw new IllegalArgumentException("Invalid task schedule interval");
        this.slotKey = slotKey;
        this.scheduledStartTime = startTime;
        this.scheduledEndTime = endTime;
        return this;
    }

    public Long getId() {
        return id;
    }

    public TaskDefinition getTaskDefinition() {
        return taskDefinition;
    }

    public WorkspaceMember getMember() {
        return member;
    }

    public WorkspaceMember getOriginalAssignedMember() { return originalAssignedMember; }
    public LocalDateTime getClaimedAt() { return claimedAt; }
    public void markClaimed() { this.claimedAt = LocalDateTime.now(); }
    public void changeExecutor(WorkspaceMember member) { this.member = member; }

    public LocalDate getScheduledDate() {
        return scheduledDate;
    }

    public TaskInstanceStatus getStatus() {
        return status;
    }

    public LocalDateTime getStartedAt() {
        return startedAt;
    }

    public LocalDateTime getCompletedAt() {
        return completedAt;
    }

    public TaskExcuseReason getExcuseReason() {
        return excuseReason;
    }

    public String getExcuseComment() {
        return excuseComment;
    }

    public boolean isRewardProcessed() {
        return rewardProcessed;
    }

    public boolean isPenaltyProcessed() {
        return penaltyProcessed;
    }

    public void start() {
        this.status = TaskInstanceStatus.IN_PROGRESS;
        this.startedAt = LocalDateTime.now();
    }

    public void pause() {
        this.status = TaskInstanceStatus.PAUSED;
    }

    public void resume() {
        this.status = TaskInstanceStatus.IN_PROGRESS;
    }

    public void cancel() {
        this.status = TaskInstanceStatus.CANCELLED;
    }

    public void release() {
        this.status = TaskInstanceStatus.RELEASED;
    }

    public void reclaim(WorkspaceMember member) {
        this.member = member;
        this.claimedAt = LocalDateTime.now();
        this.status = TaskInstanceStatus.PENDING;
    }

    public void requestApproval() {
        this.status = TaskInstanceStatus.WAITING_APPROVAL;
    }

    public void complete() {
        this.status = TaskInstanceStatus.COMPLETED;
        this.completedAt = LocalDateTime.now();
    }

    public void markMissed() {
        this.status = TaskInstanceStatus.MISSED;
    }

    public void excuse(
            TaskExcuseReason reason,
            String comment
    ) {
        this.status = TaskInstanceStatus.EXCUSED;
        this.excuseReason = reason;
        this.excuseComment = comment;
    }

    public void markRewardProcessed() {
        this.rewardProcessed = true;
    }

    public void markPenaltyProcessed() {
        this.penaltyProcessed = true;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public boolean isMandatory() {
        return mandatory;
    }

    public LocalTime getDueTime() {
        return dueTime;
    }

    public LocalTime getScheduledStartTime() { return scheduledStartTime; }
    public LocalTime getScheduledEndTime() { return scheduledEndTime; }

    public PointType getRewardPointType() {
        return rewardPointType;
    }

    public Integer getRewardAmount() {
        return rewardAmount;
    }

    public PointType getPenaltyPointType() {
        return penaltyPointType;
    }

    public Integer getPenaltyAmount() {
        return penaltyAmount;
    }

    public Integer getRewardReputationAmount() { return rewardReputationAmount; }
    public Integer getPenaltyReputationAmount() { return penaltyReputationAmount; }
}