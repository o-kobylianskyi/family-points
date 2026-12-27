// Viewing a member never changes the authenticated actor or grants permissions.
export function rewardMemberChoices(members, workspaceId) {
  return Array.isArray(members) ? members.filter(member =>
    member?.id != null && String(member.workspaceId) === String(workspaceId)) : []
}
export function rewardMemberTarget(actorId, requestedId, canManage, choices) {
  if (!canManage || requestedId == null) return actorId
  return choices.find(member => String(member.id) === String(requestedId))?.id ?? actorId
}
export function rewardMemberRows(rows, memberId, field = 'memberId') {
  return Array.isArray(rows) && memberId != null
    ? rows.filter(row => row?.[field] != null && String(row[field]) === String(memberId)) : []
}
export const rewardMemberViewKey = (identity, memberId, revision) => JSON.stringify([identity, String(memberId), revision])
export function rewardMemberSnapshot(snapshot, key) {
  return snapshot?.key === key ? snapshot : null
}
