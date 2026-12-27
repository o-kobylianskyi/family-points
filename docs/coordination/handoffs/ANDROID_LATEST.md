# Android track — latest handoff

Updated: 2026-12-27  
Repository: `o-kobylianskyi/family-points`, branch `main`  
Latest verified source commit in this batch: `7ec941229be46f971c2c9d24b13a5286f8242760`  
Latest coordination-log commit: `06feff1a31e43e380ce8a937fcfc4372bf826858`

## Goal and current status

Connect Android calendar task taps to the existing task details screen, preserving the selected calendar date on return.

**Implemented in source; not built or runtime-verified in this batch.** Four source commits:

- `2e6f1b2` — make task timeline cards clickable.
- `e8eaff6` — pass task definition, date, and slot from CalendarScreen.
- `d5de4ed` — allow CalendarScreen to restore the selected date.
- `7ec9412` — route to task details and return to Calendar.

No backend/API contract changed. The calendar’s current day view already has the reference structure: date navigation, day summary, event filters, timed agenda and untimed tasks. This batch did not redesign it.

## Verification and next action

No tests/build were run; CI and runtime are **NOT VERIFIED**. On the operator’s Windows checkout: `git pull`, Gradle sync/build, tap a timed and an untimed task, confirm the matching details open, then press Back and confirm the same calendar date remains selected.

## Separate UI finding and correction

The Android `Сім’я` button calls the family-workspace switcher; it is not the planned selector for family, shopping, personal and work areas. Commit `72aff4f` now hides it when there is no alternate family workspace. The cross-domain selector remains a separate post-BETA feature. This correction was source-only and has not been built or runtime-verified.

## Ready-to-paste continuation

Read `AGENTS.md`, `docs/coordination/PROJECT_STATE.md`, `IMPACT_REGISTER.md`, `ARCHITECTURE_DECISIONS.md`, `docs/coordination/logs/android.md`, and this handoff. Verify current `main` HEAD. Continue Android calendar task-tap verification on the local device; do not claim PASS until build and runtime evidence exist. Keep the one-family switcher no-op separate from the parked cross-domain selector.


## 2026-12-27 follow-up

- Source commit `72aff4fb633cd694932c04a8e38c88ef27355205` hides the one-family workspace switcher. Together with calendar task navigation, latest Android source commit is `72aff4fb633cd694932c04a8e38c88ef27355205`.
- No tests/build were run. Pull `main` and verify calendar task tap/back and one-family/multi-family switcher visibility.
