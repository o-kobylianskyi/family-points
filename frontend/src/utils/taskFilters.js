const COMPLETED_STATUSES = new Set(['COMPLETED', 'EXCUSED'])

export function getUnfinishedTasks(tasks = []) {
  if (!Array.isArray(tasks)) return []

  return tasks.filter(task => {
    const status = String(task?.status ?? '').trim().toUpperCase()
    return !task?.completedAt && !COMPLETED_STATUSES.has(status)
  })
}
