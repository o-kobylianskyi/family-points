import { apiRequest } from './client'

async function handleResponse(response, fallbackMessage) {
  if (!response.ok) {
    let message = fallbackMessage

    try {
      const error = await response.json()

      if (error.message) {
        message = error.message
      }
    } catch {
      // Backend не повернув JSON
    }

    const requestPath = new URL(response.url).pathname
    throw new Error(`${message} — HTTP ${response.status} · ${requestPath}`)
  }

  return response.json()
}

export async function getMemberTasks(
  token,
  workspaceId,
  memberId,
  date
) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/members/${memberId}?date=${date}`,
    { token }
  )

  return handleResponse(
    response,
    `Failed to load tasks for member ${memberId}`
  )
}

async function changeTaskStatus(
  token,
  workspaceId,
  instanceId,
  action
) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/instances/${instanceId}/${action}`,
    {
      token,
      method: 'POST',
    }
  )

  return handleResponse(
    response,
    `Failed to ${action} task ${instanceId}`
  )
}

export function startTask(
  token,
  workspaceId,
  instanceId
) {
  return changeTaskStatus(
    token,
    workspaceId,
    instanceId,
    'start'
  )
}

export function completeTask(token, workspaceId, instanceId) {
  return changeTaskStatus(token, workspaceId, instanceId, 'complete')
}

export function pauseTask(token, workspaceId, instanceId) {
  return changeTaskStatus(token, workspaceId, instanceId, 'pause')
}

export function resumeTask(token, workspaceId, instanceId) {
  return changeTaskStatus(token, workspaceId, instanceId, 'resume')
}

export function cancelTask(token, workspaceId, instanceId) {
  return changeTaskStatus(token, workspaceId, instanceId, 'cancel')
}

export function releaseTask(token, workspaceId, instanceId) {
  return changeTaskStatus(token, workspaceId, instanceId, 'release')
}

export async function createTaskDefinition(
  token,
  workspaceId,
  task
) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions`,
    {
      token,
      method: 'POST',
      body: task,
    }
  )

  return handleResponse(
    response,
    'Failed to create task'
  )
}

export async function getOpenTasks(
  token,
  workspaceId,
  date,
  memberId
) {
  const params = new URLSearchParams({ date })

  if (memberId) {
    params.set('memberId', memberId)
  }

  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/open?${params.toString()}`,
    { token }
  )

  return handleResponse(
    response,
    'Failed to load open tasks'
  )
}

export async function claimTask(
  token,
  workspaceId,
  definitionId,
  date,
  memberId
) {
  const params = new URLSearchParams({
    date,
    memberId,
  })

  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions/${definitionId}/claim?${params.toString()}`,
    {
      token,
      method: 'POST',
    }
  )

  return handleResponse(
    response,
    'Failed to claim task'
  )
}

export async function delegateTask(
  token,
  workspaceId,
  instanceId,
  toMemberId,
  reason = null
) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/instances/${instanceId}/delegate`,
    {
      token,
      method: 'POST',
      body: {
        toMemberId,
        reason,
      },
    }
  )

  return handleResponse(
    response,
    'Failed to delegate task'
  )
}

export async function getNextDefaultTaskNumber(token, workspaceId) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/next-default-number`, { token })
  return handleResponse(response, 'Failed to calculate family task number')
}

export async function getTaskDefinitions(token, workspaceId) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions`, { token })
  return handleResponse(response, 'Failed to load task definitions')
}

export async function getTaskDefinitionsByView(token, workspaceId, view) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/views/${view}`, { token })
  return handleResponse(response, `Failed to load ${view} tasks`)
}

export async function getTaskParticipants(token, workspaceId, definitionId) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/${definitionId}/participants`, { token })
  return handleResponse(response, 'Failed to load task participants')
}

export async function updateTaskDefinition(token, workspaceId, definitionId, task) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/${definitionId}`, {
    token,
    method: 'PUT',
    body: task,
  })
  return handleResponse(response, 'Failed to update task')
}

export async function setTaskDefinitionActive(token, workspaceId, definitionId, active) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/${definitionId}/active?active=${active}`, {
    token,
    method: 'PATCH',
  })
  return handleResponse(response, 'Failed to change task activity')
}


export async function getTaskInstanceHistory(token, workspaceId, instanceId) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/instances/${instanceId}/history`,
    { token }
  )
  return handleResponse(response, 'Failed to load task history')
}

export async function getTaskDefinitionHistory(token, workspaceId, definitionId) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions/${definitionId}/history`,
    { token }
  )
  return handleResponse(response, 'Failed to load task history')
}


export async function getTaskDefinition(token, workspaceId, definitionId) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions/${definitionId}`,
    { token }
  )
  return handleResponse(response, 'Failed to load task')
}


export async function getTaskSubtasks(token, workspaceId, definitionId) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions/${definitionId}/subtasks`,
    { token }
  )
  return handleResponse(response, 'Failed to load subtasks')
}


export async function getTaskDefinitionInstance(token, workspaceId, definitionId, date, slotKey = 'default') {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions/${definitionId}/instance?date=${encodeURIComponent(date)}&slotKey=${encodeURIComponent(slotKey)}`,
    { token }
  )
  if (response.status === 204) return null
  return handleResponse(response, 'Failed to load task execution')
}


export async function createTaskRewardRequest(token, workspaceId, instanceId, request) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/instances/${instanceId}/reward-requests`,
    { token, method: 'POST', body: request }
  )
  return handleResponse(response, 'Failed to create task reward request')
}

export async function getTaskRewardRequests(token, workspaceId, instanceId) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/instances/${instanceId}/reward-requests`,
    { token }
  )
  return handleResponse(response, 'Failed to load task reward requests')
}

export async function getPendingTaskRewardRequests(token, workspaceId) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/reward-requests/pending`,
    { token }
  )
  return handleResponse(response, 'Failed to load pending task reward requests')
}

export async function approveTaskRewardRequest(token, workspaceId, requestId, review) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/reward-requests/${requestId}/approve`,
    { token, method: 'POST', body: review }
  )
  return handleResponse(response, 'Failed to approve task reward request')
}

export async function rejectTaskRewardRequest(token, workspaceId, requestId, comment = '') {
  const params = comment ? `?comment=${encodeURIComponent(comment)}` : ''
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/reward-requests/${requestId}/reject${params}`,
    { token, method: 'POST' }
  )
  return handleResponse(response, 'Failed to reject task reward request')
}

export async function cancelTaskRewardRequest(token, workspaceId, requestId) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/reward-requests/${requestId}/cancel`,
    { token, method: 'POST' }
  )
  return handleResponse(response, 'Failed to cancel task reward request')
}

export async function getMemberSchedule(token, workspaceId, memberId, date) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/members/${memberId}/schedule?date=${date}`,
    { token }
  )
  return handleResponse(response, 'Не вдалося завантажити розклад завдань')
}


export async function startScheduledTask(token, workspaceId, definitionId, date, slotKey = 'default') {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions/${definitionId}/start-scheduled?date=${encodeURIComponent(date)}&slotKey=${encodeURIComponent(slotKey)}`,
    { token, method: 'POST' }
  )
  return handleResponse(response, 'Не вдалося почати заплановане завдання')
}

export async function completeScheduledTaskByManager(token, workspaceId, definitionId, date, slotKey = 'default') {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions/${definitionId}/complete-scheduled?date=${encodeURIComponent(date)}&slotKey=${encodeURIComponent(slotKey)}`,
    { token, method: 'POST' }
  )
  return handleResponse(response, 'Не вдалося підтвердити виконання завдання')
}

export async function getTaskScheduleSlots(token, workspaceId, definitionId) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/${definitionId}/schedule-slots`, { token })
  return handleResponse(response, 'Не вдалося завантажити часові слоти')
}
export async function createTaskScheduleSlot(token, workspaceId, definitionId, slotKey, startTime, endTime) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/${definitionId}/schedule-slots`,
    { token, method: 'POST', body: { slotKey, scheduledTime: startTime || null, startTime: startTime || null, endTime: endTime || null } })
  return handleResponse(response, 'Не вдалося створити слот')
}
export async function updateTaskScheduleSlot(token, workspaceId, definitionId, slotId, startTime, endTime, enabled) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/${definitionId}/schedule-slots/${slotId}`,
    { token, method: 'PUT', body: { scheduledTime: startTime || null, startTime: startTime || null, endTime: endTime || null, enabled } })
  return handleResponse(response, 'Не вдалося змінити слот')
}
export async function setTaskScheduleSlotEnabled(token, workspaceId, definitionId, slotId, enabled) {
  const response = await apiRequest(`/workspaces/${workspaceId}/tasks/definitions/${definitionId}/schedule-slots/${slotId}/enabled?enabled=${enabled}`,
    { token, method: 'PATCH' })
  return handleResponse(response, 'Не вдалося змінити активність слота')
}

export async function getTaskDefinitionPermissions(token, workspaceId, definitionId) {
  const response = await apiRequest(
    `/workspaces/${workspaceId}/tasks/definitions/${definitionId}/permissions`,
    { token }
  )
  return handleResponse(response, 'Не вдалося перевірити права на завдання')
}
