package com.olehkobylianskyi.familypoints.controller;

import com.olehkobylianskyi.familypoints.dto.*;
import com.olehkobylianskyi.familypoints.entity.*;
import com.olehkobylianskyi.familypoints.service.TaskDeadlineService;
import com.olehkobylianskyi.familypoints.service.TaskGenerationService;
import com.olehkobylianskyi.familypoints.service.TaskService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/workspaces/{workspaceId}/tasks")
@PreAuthorize("@workspaceSecurity.canAccessWorkspace(#workspaceId)")
public class TaskController {

    private final TaskService taskService;
    private final TaskGenerationService taskGenerationService;
    private final TaskDeadlineService taskDeadlineService;
    private final com.olehkobylianskyi.familypoints.service.TaskAuditService taskAuditService;
    private final com.olehkobylianskyi.familypoints.service.TaskRewardNegotiationService taskRewardNegotiationService;

    public TaskController(
            TaskService taskService,
            TaskGenerationService taskGenerationService,
            TaskDeadlineService taskDeadlineService,
            com.olehkobylianskyi.familypoints.service.TaskAuditService taskAuditService,
            com.olehkobylianskyi.familypoints.service.TaskRewardNegotiationService taskRewardNegotiationService
    ) {
        this.taskService = taskService;
        this.taskGenerationService = taskGenerationService;
        this.taskDeadlineService = taskDeadlineService;
        this.taskAuditService = taskAuditService;
        this.taskRewardNegotiationService = taskRewardNegotiationService;
    }

    @PostMapping("/definitions")
    @PreAuthorize("hasAuthority('CREATE_TASKS') && @workspaceSecurity.canAccessWorkspace(#workspaceId)")
    public ResponseEntity<TaskDefinitionResponse> createDefinition(
            @PathVariable Long workspaceId,
            @Valid @RequestBody TaskDefinitionCreateRequest request
    ) {
        TaskDefinition definition =
                taskService.createDefinition(
                        workspaceId,
                        request.getAssignmentPolicy(),
                        request.getAssignedMemberId(),
                        request.getTargetGroupId(),
                        request.getPreferredMemberId(),
                        request.getResponsibleMemberId(),
                        request.getParentTaskDefinitionId(),
                        request.isDelegationAllowed(),
                        request.getRoleMatchMode(),
                        request.getRequiredGroupRoleIds(),
                        request.getAdministrators(),
                        request.getObservers(),
                        request.getExecutors(),
                        request.getTitle(),
                        request.getDescription(),
                        request.isMandatory(),
                        request.getRecurrenceType(),
                        request.getStartDate(),
                        request.getEndDate(),
                        request.getRecurrenceDayOfWeek(),
                        request.getRecurrenceDayOfMonth(),
                        request.getRewardPointTypeId(),
                        request.getRewardAmount(),
                        request.getPenaltyPointTypeId(),
                        request.getPenaltyAmount(),
                        request.getRewardReputationAmount(),
                        request.getPenaltyReputationAmount(),
                        request.getDueTime(),
                        request.getScheduledStartTime(),
                        request.getScheduledEndTime(),
                        request.getInitialSlotTimes()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(
                        TaskDefinitionResponse.from(
                                definition
                        )
                );
    }

    @GetMapping("/definitions/next-default-number")
    @PreAuthorize("hasAuthority('CREATE_TASKS') && @workspaceSecurity.canAccessWorkspace(#workspaceId)")
    public java.util.Map<String, Long> nextDefaultTaskNumber(@PathVariable Long workspaceId) {
        return java.util.Map.of("number", taskService.nextDefaultTaskNumber(workspaceId));
    }

    @GetMapping("/definitions")
    public List<TaskDefinitionResponse> getDefinitions(
            @PathVariable Long workspaceId
    ) {
        return taskService
                .getDefinitions(workspaceId)
                .stream()
                .map(TaskDefinitionResponse::from)
                .toList();
    }


    @GetMapping("/definitions/{definitionId}/instance")
    public ResponseEntity<TaskInstanceResponse> getDefinitionInstance(@PathVariable Long workspaceId, @PathVariable Long definitionId, @RequestParam LocalDate date, @RequestParam(defaultValue = "default") String slotKey) {
        TaskInstance instance = taskService.getInstanceForDefinitionDate(workspaceId, definitionId, date, slotKey);
        return instance == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(TaskInstanceResponse.from(instance));
    }

    @GetMapping("/definitions/{definitionId}/subtasks")
    public List<TaskDefinitionResponse> getSubtasks(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId
    ) {
        return taskService.getSubtasks(workspaceId, definitionId).stream()
                .map(TaskDefinitionResponse::from)
                .toList();
    }

    @GetMapping("/definitions/{definitionId}")
    public TaskDefinitionResponse getDefinition(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId
    ) {
        return TaskDefinitionResponse.from(taskService.getDefinition(workspaceId, definitionId));
    }

    @GetMapping("/definitions/{definitionId}/permissions")
    public java.util.Map<String, Boolean> getDefinitionPermissions(
            @PathVariable Long workspaceId, @PathVariable Long definitionId) {
        var definition = taskService.getDefinition(workspaceId, definitionId);
        return java.util.Map.of("canManage", taskService.canManageDefinition(definition));
    }

    @PutMapping("/definitions/{definitionId}")
    public TaskDefinitionResponse updateDefinition(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId,
            @Valid @RequestBody TaskDefinitionCreateRequest request
    ) {
        return TaskDefinitionResponse.from(taskService.updateDefinition(workspaceId, definitionId, request));
    }

    @PatchMapping("/definitions/{definitionId}/active")
    public TaskDefinitionResponse setDefinitionActive(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId,
            @RequestParam boolean active
    ) {
        return TaskDefinitionResponse.from(taskService.setDefinitionActive(workspaceId, definitionId, active));
    }

    @GetMapping("/definitions/{definitionId}/participants")
    public List<TaskParticipantResponse> getParticipants(@PathVariable Long workspaceId, @PathVariable Long definitionId) {
        return taskService.getParticipants(workspaceId, definitionId).stream()
                .map(p -> new TaskParticipantResponse(p, taskService.getActorName(workspaceId, p))).toList();
    }

    @GetMapping("/definitions/views/{view}")
    public List<TaskDefinitionResponse> getDefinitionsByView(@PathVariable Long workspaceId, @PathVariable String view) {
        return taskService.getDefinitionsByParticipation(workspaceId, view).stream().map(TaskDefinitionResponse::from).toList();
    }

    @PostMapping("/definitions/{definitionId}/instances")
    public ResponseEntity<TaskInstanceResponse> createInstance(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId,
            @RequestParam LocalDate date
    ) {
        TaskInstance instance =
                taskService.createInstance(
                        workspaceId,
                        definitionId,
                        date
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(
                        TaskInstanceResponse.from(instance)
                );
    }

    @GetMapping("/members/{memberId}")
    public List<TaskInstanceResponse> getMemberTasks(
            @PathVariable Long workspaceId,
            @PathVariable Long memberId,
            @RequestParam LocalDate date
    ) {
        return taskService
                .getMemberTasks(
                        workspaceId,
                        memberId,
                        date
                )
                .stream()
                .map(TaskInstanceResponse::from)
                .toList();
    }


    @PostMapping("/definitions/{definitionId}/complete-scheduled")
    public TaskInstanceResponse completeScheduledByManager(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId,
            @RequestParam LocalDate date,
            @RequestParam(defaultValue = "default") String slotKey
    ) {
        return TaskInstanceResponse.from(taskService.completeScheduledByManager(workspaceId, definitionId, date, slotKey));
    }

    @PostMapping("/definitions/{definitionId}/start-scheduled")
    public TaskInstanceResponse startScheduledOccurrence(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId,
            @RequestParam LocalDate date,
            @RequestParam(defaultValue = "default") String slotKey
    ) {
        return TaskInstanceResponse.from(taskService.startScheduledOccurrence(workspaceId, definitionId, date, slotKey));
    }

    @GetMapping("/members/{memberId}/schedule")
    public List<TaskScheduleOccurrenceResponse> getMemberSchedule(
            @PathVariable Long workspaceId,
            @PathVariable Long memberId,
            @RequestParam LocalDate date
    ) {
        return taskService.getMemberSchedule(workspaceId, memberId, date);
    }

    @GetMapping("/open")
    public List<TaskDefinitionResponse> getOpenTasks(
            @PathVariable Long workspaceId,
            @RequestParam LocalDate date,
            @RequestParam(required = false) Long memberId
    ) {
        return taskService.getOpenDefinitions(workspaceId, date, memberId).stream()
                .map(TaskDefinitionResponse::from).toList();
    }

    @PostMapping("/definitions/{definitionId}/claim")
    public TaskInstanceResponse claim(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId,
            @RequestParam LocalDate date,
            @RequestParam Long memberId
    ) {
        return TaskInstanceResponse.from(taskService.claim(workspaceId, definitionId, date, memberId));
    }

    @PostMapping("/instances/{instanceId}/delegate")
    public TaskInstanceResponse delegate(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId,
            @Valid @RequestBody TaskDelegationRequest request
    ) {
        return TaskInstanceResponse.from(taskService.delegate(workspaceId, instanceId, request.getToMemberId(), request.getReason()));
    }

    @PostMapping("/instances/{instanceId}/start")
    public TaskInstanceResponse start(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return TaskInstanceResponse.from(
                taskService.start(
                        workspaceId,
                        instanceId
                )
        );
    }

    @PostMapping("/instances/{instanceId}/pause")
    public TaskInstanceResponse pause(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return TaskInstanceResponse.from(taskService.pause(workspaceId, instanceId));
    }

    @PostMapping("/instances/{instanceId}/resume")
    public TaskInstanceResponse resume(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return TaskInstanceResponse.from(taskService.resume(workspaceId, instanceId));
    }

    @PostMapping("/instances/{instanceId}/cancel")
    public TaskInstanceResponse cancel(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return TaskInstanceResponse.from(taskService.cancel(workspaceId, instanceId));
    }

    @PostMapping("/instances/{instanceId}/release")
    public TaskInstanceResponse release(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return TaskInstanceResponse.from(taskService.release(workspaceId, instanceId));
    }

    @PostMapping("/instances/{instanceId}/approve-completion")
    public TaskInstanceResponse approveChildCompletion(
            @PathVariable Long workspaceId, @PathVariable Long instanceId) {
        return TaskInstanceResponse.from(taskService.approveChildCompletion(workspaceId, instanceId));
    }

    @PostMapping("/instances/{instanceId}/complete")
    public TaskInstanceResponse complete(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return TaskInstanceResponse.from(
                taskService.complete(
                        workspaceId,
                        instanceId
                )
        );
    }

    @PostMapping("/instances/{instanceId}/miss")
    public TaskInstanceResponse miss(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return TaskInstanceResponse.from(
                taskService.miss(
                        workspaceId,
                        instanceId
                )
        );
    }

    @PostMapping("/instances/{instanceId}/excuse")
    public TaskInstanceResponse excuse(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId,
            @Valid @RequestBody TaskExcuseRequest request
    ) {
        return TaskInstanceResponse.from(
                taskService.excuse(
                        workspaceId,
                        instanceId,
                        request.getReason(),
                        request.getComment()
                )
        );
    }


    @PostMapping("/instances/{instanceId}/reward-requests")
    public TaskRewardRequestResponse createRewardRequest(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId,
            @Valid @RequestBody TaskRewardRequestCreateRequest request
    ) {
        return taskRewardNegotiationService.create(workspaceId, instanceId, request);
    }

    @GetMapping("/instances/{instanceId}/reward-requests")
    public List<TaskRewardRequestResponse> getRewardRequests(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return taskRewardNegotiationService.list(workspaceId, instanceId);
    }

    @GetMapping("/reward-requests/pending")
    public List<TaskRewardRequestResponse> getPendingRewardRequests(
            @PathVariable Long workspaceId
    ) {
        return taskRewardNegotiationService.listPending(workspaceId);
    }

    @PostMapping("/reward-requests/{requestId}/approve")
    public TaskRewardRequestResponse approveRewardRequest(
            @PathVariable Long workspaceId,
            @PathVariable Long requestId,
            @Valid @RequestBody TaskRewardRequestReviewRequest request
    ) {
        return taskRewardNegotiationService.approve(workspaceId, requestId, request);
    }

    @PostMapping("/reward-requests/{requestId}/reject")
    public TaskRewardRequestResponse rejectRewardRequest(
            @PathVariable Long workspaceId,
            @PathVariable Long requestId,
            @RequestParam(required = false) String comment
    ) {
        return taskRewardNegotiationService.reject(workspaceId, requestId, comment);
    }

    @PostMapping("/reward-requests/{requestId}/cancel")
    public TaskRewardRequestResponse cancelRewardRequest(
            @PathVariable Long workspaceId,
            @PathVariable Long requestId
    ) {
        return taskRewardNegotiationService.cancel(workspaceId, requestId);
    }


    @GetMapping("/definitions/{definitionId}/history")
    public List<TaskAuditEventResponse> getDefinitionHistory(
            @PathVariable Long workspaceId,
            @PathVariable Long definitionId
    ) {
        return taskAuditService.getDefinitionHistory(workspaceId, definitionId);
    }

    @GetMapping("/instances/{instanceId}/history")
    public List<TaskAuditEventResponse> getInstanceHistory(
            @PathVariable Long workspaceId,
            @PathVariable Long instanceId
    ) {
        return taskAuditService.getInstanceHistory(workspaceId, instanceId);
    }


    @PostMapping("/generate")
    @PreAuthorize("hasAuthority('MANAGE_TASKS') && @workspaceSecurity.canAccessWorkspace(#workspaceId)")
    public List<TaskInstanceResponse> generate(
            @PathVariable Long workspaceId,
            @RequestParam LocalDate date
    ) {
        return taskGenerationService
                .generateForWorkspace(workspaceId, date)
                .stream()
                .map(TaskInstanceResponse::from)
                .toList();
    }

    @PostMapping("/process-deadlines")
    @PreAuthorize("hasAuthority('MANAGE_TASKS') && @workspaceSecurity.canAccessWorkspace(#workspaceId)")
    public List<TaskInstanceResponse> processDeadlines(
            @PathVariable Long workspaceId,
            @RequestParam LocalDateTime now
    ) {
        return taskDeadlineService
                .processDeadlines(workspaceId, now)
                .stream()
                .map(TaskInstanceResponse::from)
                .toList();
    }
}