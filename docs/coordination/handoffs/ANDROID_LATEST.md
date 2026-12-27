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


## 2026-12-27 calendar add-flow follow-up

- Web reference reviewed: `frontend/src/pages/CalendarPage.jsx`, `frontend/src/pages/CalendarPage.css`, `frontend/src/components/CreateTaskModal.jsx`. It selects an hour, shows a plus at the upper right, opens Task/Event choices, prefills task date/time, and keeps Event disabled until its API is available.
- Android source commits: `f9a8554`, `96ecab2`, `b3beba9`, `a2f3deb`. Day timeline has selectable hour rows, collapsed empty intervals, expand controls, and a top-aligned add menu. Task routes to existing CreateTaskScreen with selected date and deadline; cancel/create returns to Calendar at that date. Event is disabled to match Web. Existing tap-to-open task details remains connected.
- Reviewed Backend main commit `6826aa3e0862de8fc56bfcf584567df4d91a670a` (updated default deadline projection); Android consumes the same calendar DTO, no new API contract.
- No build/tests/CI/device verification run. Latest reviewed main before this handoff: `6826aa3e0862de8fc56bfcf584567df4d91a670a`; pull current `main`, build and manually verify the listed flow.

## Ready-to-paste continuation update

Review `AGENTS.md`, project state, impact register, architecture decisions, Android log and this handoff; check latest `main`. On the Windows checkout, pull and run the Android app. Verify: (1) tap hour/time highlights row and plus stays top-right, (2) choose Task and see date/deadline prefilled, (3) cancel or create returns to the selected day, (4) Event is disabled with API-unavailable reason, and (5) tapping a task card opens details and Back returns to Calendar. Do not claim PASS before actual build/device evidence. No backend/API work is needed for this UI parity change.


## 2026-12-27 deadline time picker parity

- Web task form reviewed: deadline is selected with a centered hour/minute wheel and has clear and done actions. Android now uses the same interaction in `CreateTaskScreen`; selected calendar time is passed through, blank time opens at 18:00, and clearing sends no deadline.
- Android supports localized labels for UK/DE/EN/RU. The wheel has 24 hour values and 60 minute values, snap-centered selection, and tap-to-center.
- Source commits: `5c7cf036cdd93ae7b4bf960bcbae3be5c5186692`, `6dcf22d98e00013b6c7595c59d92e63740a074b2`, `353bbfe0b7e4e4c2f6e5a65946a7411c4f5e2c00`, `8958340955144540e83c7b03e18e63d8667e05c2`. Journal update commit: `6c68eaeeecc4da865bb5ffcae11be97076cbcd04`.
- No API/backend/database changes. No tests, Gradle build, CI, emulator or device verification was run. Pull current `main`, sync and build in Android Studio, then verify wheel snapping, no-time clear, and calendar-prefilled time.

- Follow-up: screenshot review exposed missing commas after the four localized `dueTimeHint` named arguments; fixed in `CreateTaskStrings.kt`, source commit `7c7d3ebcdfbf1166479210ef5726513df529b456`. No local Gradle build run; sync `main` and rebuild to verify.


## 2026-12-27 Android task editing parity

- Web has a management action when backend permissions report `canManage=true`; edit form is prefilled and calls the existing task-definition PUT endpoint. Android details had no edit action or update route.
- Added localized Edit to Android's management section, routed to the existing task form with task/participant values populated, then used the existing server PUT endpoint and returned to details. Editing excludes its own title from duplicate checks and hides template selection.
- Latest source commit: `f85228cb79368673f4fa17bdb6d4423dd8f189dd`. Source commits in this batch: `378ec61cbd8d0e373eb4ef05473e72dd367f7105`, `a4e665294b5ca301dc3a2746a5b3105d4030807a`, `49e52868b1cfedc68407698a51ae6932250cb857`, `bf6eeefd74d8e9d92327d307eeb8519dcdf967aa`, `03053853e3ee29356ab89dd228eebe1511a3cf06`, `b37f5d9f8f0dde3ab1fd4f7a0aa952fdbbbf7113`, `8cdd81b58b5052ce861e6f178697cd3d9dd140a1`, `f85228cb79368673f4fa17bdb6d4423dd8f189dd`.
- No backend contract/database changes. No tests, Gradle build, CI, emulator or device verification. Next: pull `main`, build, confirm only managers see Edit, edit/save a task, and verify return to the same details/calendar context with refreshed values.


## 2026-12-27 Dashboard task cards

- Root cause: dashboard cards rendered title/status but had no click handler. Added card click and Activity route to the existing task details screen, passing definition ID, scheduled date and slot key; Back returns to Dashboard.
- Source commits: `031b6a66406bb18cb171773477bdc86b1e96f6e2` and `641e0d95a54d48d78d21967026db704d92d5cf37`.
- No backend/API or database changes. No tests, Gradle build, CI, emulator or device verification. Pull `main`; verify dashboard tap opens the matching task execution and Back returns Home.
