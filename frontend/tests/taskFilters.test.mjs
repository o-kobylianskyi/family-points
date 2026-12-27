import test from 'node:test'
import assert from 'node:assert/strict'

import { getUnfinishedTasks } from '../src/utils/taskFilters.js'

test('completed tasks are hidden from unfinished tasks by status or completion timestamp', () => {
  const completedByStatus = { id: 1, status: 'COMPLETED' }
  const completedByTimestamp = { id: 2, status: 'PENDING', completedAt: '2026-12-27T12:00:00' }
  const completedLowercase = { id: 3, status: 'completed' }
  const unfinished = { id: 4, status: 'IN_PROGRESS' }

  assert.deepEqual(
    getUnfinishedTasks([completedByStatus, completedByTimestamp, completedLowercase, unfinished]),
    [unfinished]
  )
})

test('overdue unfinished tasks stay visible', () => {
  const overduePending = {
    id: 5,
    status: 'PENDING',
    scheduledDate: '2026-12-20',
    dueTime: '09:00',
    completedAt: null,
  }
  const missed = {
    id: 6,
    status: 'MISSED',
    scheduledDate: '2026-12-19',
    completedAt: null,
  }

  assert.deepEqual(getUnfinishedTasks([overduePending, missed]), [overduePending, missed])
})

test('excused tasks stay out of unfinished list', () => {
  assert.deepEqual(getUnfinishedTasks([{ status: 'EXCUSED' }]), [])
})
