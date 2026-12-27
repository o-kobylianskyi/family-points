# FamilyPoints — AFTER_INTERIM_BETA backlog

**Feature-freeze decision: 2026-10-24.** The current goal is to stabilize and publish an interim BETA using work already underway. This file is **not a task list for immediate development**.

## Parked feature initiatives

| ID | Idea | Existing specification | Status |
|---|---|---|---|
| BKL-001 | Ready-made family templates, starter bundles and importable task/group/reward structures | [ADR-TEMPLATES-001](../architecture/ADR-TEMPLATES-001.md), IMP-0008; XTR-20261024-P-01..04 | AFTER_INTERIM_BETA |
| BKL-002 | Administrator family data reset with password confirmation, selective keep/clear checkboxes and restart initial setup | [ADR-FAMILY-RESET-001](../architecture/ADR-FAMILY-RESET-001.md), IMP-0009; XTR-20261024-P-05..08 | AFTER_INTERIM_BETA |
| BKL-003 | Adult or scoped group administrator records actual child reward receipt, factual delivery/start/end time and corrects duration/price/status with audit | RewardRequest/RewardPurchase lifecycle; existing READY/REDEEMED and ledger | AFTER_INTERIM_BETA |
| BKL-004 | Private task templates: save existing task, instantiate and assign quickly; child accepts or authorized adult records acceptance | ADR-TEMPLATES-001; current TaskDefinition/TaskInstance/Claim/Complete | AFTER_INTERIM_BETA |
| BKL-005 | Adult-controlled task execution history corrections: backdate acceptance/start/completion, re-evaluate points, correct approvals and erroneous child operations | TaskInstance history, scoped group permissions and points/reputation ledger | AFTER_INTERIM_BETA |

| BKL-006 | Personal reward templates and ready-made reward presets: reuse price, type, time/window constraints, stock/usage limits, approval and eligibility, edit before activation | Existing RewardDefinition/availability and BKL-001 family starter packs | AFTER_INTERIM_BETA |
| BKL-007 | Restore and maintain standard family currencies POINTS/COPPER/SILVER/GOLD for existing workspaces; provide idempotent onboarding defaults, configurable visibility without erasing balances; suggest + persist localized singular/few/many forms by currency and language across Web and Android | Existing point types, CurrencyFormsSettings, CurrencyFormsSection, /point-name-forms | BETA_REGRESSION_TRIAGE + FOLLOWUP |

| BKL-008 | Time-limited rewards run an authoritative countdown upon actual receipt/use start, display remaining time and signal at expiry to child/parent across Android/Web | BKL-003 adult fulfillment; RewardPurchase/RewardRequest lifecycle and V36 reward availability windows (distinct from consumption timer) | AFTER_INTERIM_BETA |

| BKL-009 | Android installed-app reward: select a permitted device app as the reward, mirror its display name/icon, save stable app identifier and launch it directly when the authorized reward-use session begins | BKL-003 delivery, BKL-008 timer, later Device Owner/app access controls | AFTER_INTERIM_BETA |
| BKL-010 | Switchable Family/Home, Work and other spheres with sphere-scoped data, configurable modules and focused views | Proposed multi-sphere model below; compatibility checkpoint for #68/#69 | AFTER_INTERIM_BETA |
### BKL-009 — Installed Android app as a reward
- Parent/authorized member selects an installed Android application (game, video player, etc.) from an on-device picker; Android obtains its human-readable app label, icon and package identifier. Show chosen app icon/title in Android, synchronize safe metadata and a vetted icon asset to Backend for consistent Web/other-device display; icon bytes must not be treated as trusted HTML/SVG. App name/icon may change on updates and are cacheable previews, not identity.
- Persist the stable **Android package name** as the application reference (plus optional device scope, source app label/icon snapshots); don't store an ephemeral launcher intent/shortcut URI as the primary reference. At reward use time, Android resolves an available launch intent for that package locally and provides a one-tap **Start reward / Launch app** action. Web displays the attached app but cannot directly start an Android app. If the app is missing, disabled, unlaunchable, or only installed on another device, show clear unavailable/install instructions instead of silently substituting another package.
- Parent sets price, validity, approval policy and optional allowed time just like other rewards. Purchase/approval remains distinct from fulfillment; an explicit authorized **Start** must atomically begin the BKL-008 server-authoritative countdown and then launch the app. Network/retry must not double-debit or start multiple use sessions. Handle launch failure with transparent retry/stop/resume policy (define before implementation).
- Android package visibility on Android 11+ must use appropriately scoped queries or a user-selected app picker; avoid requesting indiscriminate installed-app access without need. The app icon, installed list and device association are sensitive device metadata, shared only under proper family permissions and explicit selection.
- **Limitation:** app launching is possible in ordinary Android mode, but simply starting an app does not give FamilyPoints the right to forcibly close/lock it when time expires. Time end notification uses BKL-008; automated enforcement requires an independently designed Device Owner / permitted device-policy mode. Android background-launch restrictions mean launch should occur from a foreground user action.
- Acceptance: different phones with different installed apps, offline/online, package removed or renamed, Android version queries, profile/device switch, Web thumbnail, icon fallback, launch intents, repeat-tap idempotency, purchase ledger unchanged, and timer 5/2/1-minute sound policy. 

### BKL-010 — Switchable product spheres and configurable modules

**Status: AFTER_INTERIM_BETA.** This is a future platform direction; it does not change the current interim-BETA priority.

#### Initial model to validate
- A signed-in account may have access to several independent spheres/contexts, for example Family/Home and Work. Show a context picker after sign-in when the account has more than one context; with a single context, open it directly. Keep a quick switcher available inside the app.
- A sphere is a data and permission boundary backed by a workspace/context membership. Family/Home and Work data do not mix: tasks, lists, members, permissions, notifications and offline caches remain scoped to their context.
- A focused interface such as Shopping is initially a **view/mode inside the Family/Home sphere**, not a separate data realm. It opens the selected shopping list and offers the small set of actions needed while shopping, with an easy return to the full family interface. Adult household tasks and day plans can be a family-visible task scope/view. Treat either as a separate sphere only when ownership or access must be independently managed.
- Context switch changes the server-selected workspace scope; it must not copy, link or expose records across contexts implicitly. Cross-context reuse, if desired later, is an explicit copy/share workflow with permission review.
- Keep two settings distinct:
  1. **Access/configuration:** an owner or administrator controls which modules are available to each member/role in a sphere (for example, children do not get receipts, price analytics, or work tasks).
  2. **Personal presentation:** each user can hide, reorder or pin modules they do not want in their own navigation. Hiding a module does not grant or revoke server permissions.
- Remember each user's preferred last context and module layout, but always enforce current membership and server-side authorization when opening or switching. Context labels and notifications must clearly indicate where an action belongs.

#### Decisions required before implementation
- Whether “sphere” is an existing Workspace with a typed purpose or a new context abstraction; how a person joins multiple families/workspaces and an employer workspace.
- Default module sets by sphere, administrator vs personal controls, and how child/guest permissions affect available modules.
- Whether Adult Home Tasks are only a filtered family task scope or a separately permissioned module; which existing task data is visible to children.
- Whether Shopping stays a focus mode or can be created as a standalone personal sphere; whether a shopping appointment is a calendar event in the same Home context.
- Context switching with unsaved edits, deep links, push notifications, Android offline queue/cache partitioning, stale dataEpoch and revoked membership.
- How future #68/#69 product/list/calendar work stays context-scoped and avoids assuming every user has one family workspace. Revisit their data contracts before implementation; this backlog entry does not authorize changing their current accepted scope.

#### Acceptance for a future architecture package
- Publish a domain model and permission matrix for Account, Workspace/Context, Membership, ModuleConfiguration and personal navigation preferences.
- Show a context picker and quick switch for a test account with Family/Home and Work contexts; demonstrate that unauthorized contexts are not listed or accessible by direct URL/API.
- Verify child vs adult module availability, separately from personal hide/reorder settings.
- Verify data isolation for tasks, shopping lists, calendar entries, notifications, and Android offline operations across two contexts.
- Define migration and compatibility behavior for current single-family accounts before making schema or API changes.

### Currency regression and forms acceptance
- User reports that previously present GOLD/SILVER/COPPER are missing and only POINTS remains. This is a *potential regression of preexisting configuration*, not evidence that currencies were intentionally removed. Confirm whether the three point types are missing in database/API for this workspace, disabled, or hidden by Web/Android UI; compare fresh workspace vs existing and role/permission effects. **Do not insert duplicates or mutate existing balances.**
- Restore the four standard selectable types POINTS, COPPER, SILVER, GOLD for workspaces where expected, respecting intentional per-family disabling and legacy accounts. Correct backend seeding/onboarding or client filtering as root cause warrants.
- Currency quantity forms must be automatically prefilled for known built-ins, in UK/RU/EN/DE, following numeric plural rules, while allowing admin override; **user must not manually populate 12 fields per currency**. Examples uk: 1 бал, 2 бали, 5 балів; 1 мідна монета, 2 мідні монети, 5 мідних монет; 1 срібна монета, 2 срібні монети, 5 срібних монет; 1 золота монета, 2 золоті монети, 5 золотих монет. Handle 11–14, 21, 22, 25; retain configured custom forms; do not silently overwrite existing overrides.
- Current Web `CurrencyFormsSettings.jsx` already supplies **suggested but unsaved** defaults for all four built-ins; `formatCurrencyAmount.js` has built-in display fallback **only for POINTS**; Android `CurrencyFormsSection.kt` appears to initialize fields only from saved rows. Close this discrepancy in coordinated Backend/Web/Android package, then test API, actual user-visible forms and rendering rather than assuming suggestion means automatic persistence.
- Missing builtin currencies and wrong numeric labels are BETA stabilization defects if reported from installed build; automated default language-form population can be delivered alongside the fix without broadening into unrelated currency systems.

### BKL-008 — Timed reward consumption and end signal
- Example: 30-minute game reward; purchase/approval does **not** start the timer. Child or authorized parent explicitly starts actual consumption (fulfillment), with immutable server-recorded `startedAt`, `durationSeconds`, `endsAt` and a distinguishable event actor; BKL-003 may record/backdate delivery, but manual historical correction must not generate an incorrect real-time alarm.
- Backend is time authority. Persist countdown across app closure, sleep, Android rotation/restart, device switch and unstable connectivity; no second grant or duplicate debit upon resume/retry. Web/Android display remaining time and state (not started/running/expired, plus approved pause/resume/extension if subsequently designed).
- On expiry, Android alerts via notification/sound if OS permissions and background restrictions permit; in-app visual/sound alert while foreground.
- **Countdown warning pattern (default):** at **5:00 remaining** play **one short beep**, at **2:00** play **two short beeps**, at **1:00** play **three short beeps**. At 0:00 play a distinct completion sound/notification. Keep short beep intervals clear enough to count, avoid overlapping playback, and offer mute/volume and enable/disable warning settings for parents.
- Each threshold is a one-shot transition for a particular reward-use session; app resume/recomposition, device reconnect or server synchronization must not replay warnings that have already elapsed. If a threshold is skipped while offline/asleep, show the accurate remaining/expired status instead of queuing obsolete beeps. Device/OS restrictions make background delivery best-effort. Web offers in-page warning and browser notification when permitted; browser/background notifications are best-effort, not guaranteed if tab/browser is closed. Parent can see status and be notified when delivery options allow. Never promise guaranteed audio/alarm delivery on all devices.
- Time-window of availability (when reward may be acquired) is NOT the same as consumed-time countdown. Keep ledgers, family-role permissions, consent, server authorization, and cross-workspace isolation intact. Define optional parent stop/extend and no force device lockdown as separate implementation decisions. Verify app restart, offline recovery, server clock skew, duplicate start requests, and device Doze/battery restrictions.
- Planned after interim BETA as a new capability, unless user explicitly reprioritizes. Existing TIME reward purchase flow must remain usable in current BETA.

### Detailed acceptance notes for BKL-003 and BKL-005

**BKL-003 — Reward delivery by an authorized adult.** Child submits request, parent approves, purchase/debit happens once, then actual fulfillment is separately acknowledged by the child or a parent / group administrator with delegated rights scoped to that child. Record `occurredAt` (actual receipt/start/end), `recordedAt` (time entered), actor, recipient, reason, and original vs new values. Permit backdated factual delivery and correcting duration, receipt status and price. Never equate approval with delivery. Any adjustment of purchased price creates a compensating ledger entry rather than rewriting historic transactions. Guard approval/fulfillment and purchase against duplication, cross-family leaks and expired/unauthorized role scopes.

**BKL-005 — Parent correction of task history.** On a specific TaskInstance/task occurrence, an authorized family parent or delegated group manager can (1) mark accepted/in-progress on child's behalf with actual past timestamp; (2) record or amend actual start/end/completion time; (3) mark completed/approved/rejected or undo incorrect action with required reason; (4) re-evaluate earned points/reputation and create delta adjustment(s) rather than mutate/delete history; (5) review all adjustments as actor/action/time-old→new, with explicit disclosure to the child. Preserve immutable `recordedAt` and separately editable, auditable `occurredAt`. Check recurring tasks, group/shared assignments, already paid task points, streaks, time limits, approval rules and refund/recalculation policies; prevent duplicate payout, self-approval loopholes, cross-workspace access and member/group manager privilege escalation. UI should support correction from child operation history, not just editing a TaskDefinition master record. No actual child event should be silently manufactured as child-authored; display 'recorded by parent on behalf of child'.

**Release freeze:** Existing approved-reward purchase failure, logout, incorrect task completion, duplicate debit or offline synchronization defects remain present-BETA bugs, irrespective of deferred adult correction functionality. This backlog records future product features only. Do not start new cross-track XTR/IMP or source changes before the interim BETA is released and verified or the user explicitly reprioritizes.



## Intake rules
1. Minor bugs/regressions/UX adjustments to **current** behavior belong to existing stabilization work, not this deferred backlog.
2. New substantial capabilities, systemic refactors and new global initiatives go here with a short description, affected tracks and referenced prior design; **do not create new XTR/IMP or start implementation**.
3. Urgent data loss, security, tenant isolation, auth and release-blocking faults are allowed release blockers. Explain any scope impact to the user instead of silently expanding the feature list.
4. Review and prioritize parked features **after** interim BETA has actually been released and verified, or when the user expressly changes the freeze.
5. Maintain independent CI, backup/restore, release qualification, Android signed install and BETA smoke tests. No deployment is implied by this backlog.

### New ideas awaiting later triage
Append `BKL-00N — Title; value; impacted track(s); dependencies; status AFTER_INTERIM_BETA`.
