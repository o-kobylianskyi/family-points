# FamilyPoints — cross-track impact register

**Every chat must review this file after fetching current HEAD.** Change proposal is registered BEFORE breaking implementation. Consumer ACK = impact reviewed, not deployed. Status vocabulary: PROPOSED, ACK NEEDED, IN_PROGRESS, BLOCKED, READY FOR VERIFICATION, VERIFIED, CLOSED, SUPERSEDED. Mark consumer checkboxes only after active code/contract review and dated note in its journal.

## IMP-0001 — Soft Family visuals and family/member images
- Producer / date: Web + Architecture / 2026-10-22. Status: **ACK NEEDED**.
- Change: agreed Soft Family Web baseline, shared illustration/card direction; native Android should align visually without copying React. User-editable family cover/member photos are future requirements, **not proven API functionality**.
- Consumers: Android [x]; Backend [ ]; Release [ ]; Architecture [ ].
- Actions: Android compare real screenshots; Backend/Architecture define tenant-scoped image storage, upload/delete/auth/cache/API; Release verify asset and theme acceptance.
- Evidence: root development log 2026-10-22; Web dashboard/style changes `54b4203`, newer style commit `5cd66da` (repository inspection). Gate: no claim of final Web/Android parity or public release without verified acceptance.
- **Android review 2026-10-22 (ACK, NOT VERIFIED):** inspected Compose Theme and Android navigation/source; current theme is light-only, and native Soft Family visual parity/avatars are not complete. Media storage/API remains an Architecture+Backend dependency. See `logs/android.md`.

- **User-confirmed visual target (Android, 2026-10-22):** user supplied exact Light and Dark phone mockups as the Android Soft Family target. Android specification (both reference hashes, component anatomy, theme-setting behavior and open acceptance matrix): `docs/ANDROID_SOFT_FAMILY_UI_SPEC.md`. Visual agreement is NOT build/device acceptance and adds no new API contract.

- **User clarification (2026-10-22; Android + Web visual acceptance):** do NOT insert full mockup images or cropped cards with embedded text as UI. Rebuild live native/Web controls and dynamic data, adapt layout, isolate text-free illustration assets only, and localize all labels/content. Exact rules in `docs/ANDROID_SOFT_FAMILY_UI_SPEC.md` and `docs/FAMILYPOINTS_SOFT_FAMILY_DESIGN.md`; this is a design constraint, NOT evidence of implementation, testing or accepted visual parity.

## IMP-0002 — Registration, Google, username and invitation contracts
- Producer / date: Backend + Architecture / 2026-10-22. Status: **ACK NEEDED**.
- Change: anonymous username-availability matcher correction, Google auth/invite routes/CORS and registration feature flags affect clients and deployment.
- Consumers: Web [x]; Android [x]; Release [ ]; Architecture [ ].
- Actions: compare real `/auth/*` DTOs, error semantics, SecurityConfig, origin/env flags, active workspace; negative auth cases; Release verify tagged server vs actual BETA.
- **Web review 2026-10-22 (ACK, not verified):** React auth/Google/password API, AuthContext and Backend username/Google/SecurityConfig source reviewed at `43e990ead`; real BETA behavior and cross-client negative tests still pending. See `logs/web.md`.
- Evidence: root development log `a2a5bc5` and deployment journal 2026-10-21. Gate: source fixes do not imply deployed BETA success.
- **Android review 2026-10-22 (ACK, NOT VERIFIED):** inspected AuthApi/AuthSessionManager and Backend username-availability endpoint. Native password/Google/workspace APIs are present; username availability and invitation acceptance are absent from reviewed native AuthApi. Requires signed-device Google test and BETA contract checks. See `logs/android.md`.

## IMP-0003 — Android release runtime crash and APK publishing
- Producer / date: Android / 2026-10-22. Status: **BLOCKED pending real-device acceptance**.
- Change: release APK 0.1.0-beta.1 startup `IllegalAccessError` reported/reproduced; experimental scoped R8 optimization removed in source.
- Consumers: Release [ ]; Web [x]; Backend [ ].
- Actions: Android rebuild signed versionCode 2 using same key, in-place update/install and launch/login test on phone; Release verify SHA256, version, publication and rollback; clients re-check any API/download metadata change.
- **Web review 2026-10-22 (ACK; BLOCKED pending Android/Release):** `/download` APK/manifest/SHA Web sources reviewed at `43e990ead`; no signed APK/device/server validation by Web. See `logs/web.md`.
- Evidence: development log; source fix `ba0b135`; `docs/ANDROID_APK_DISTRIBUTION.md`. Gate: do **not** publish unverified APK.
- **Android producer review 2026-10-22 (ACK of source; STILL BLOCKED):** reviewed Gradle release source fix and Android release documentation. Real signed versionCode 2 upgrade/startup/login evidence is still required before Release publication. See `logs/android.md`.

## IMP-0004 — Global identity + isolated multi-workspace model
- Producer / date: Architecture / 2026-10-22. Status: **ACK NEEDED** (product design agreed; actual code needs review).
- Change: one global account can join separate families; invitation context persists across registration/Google flow; membership, rights, ledger and task references remain tenant-scoped.
- Consumers: Backend [ ]; Web [x]; Android [x]; Release [ ].
- Actions: two-family negative authorization/invite tests, correct switching/token scope, onboarding and invitations in both clients; release isolation gate.
- **Web review 2026-10-22 (ACK, not verified):** AuthContext, family selector and scoped API client reviewed at `43e990ead`; tenant-negative and invitation E2E tests remain pending. See `logs/web.md`.
- Evidence: `docs/MULTI_FAMILY_ONBOARDING_PLAN.md` and concept journal 2026-10-13.
- **Android review 2026-10-22 (ACK, NOT VERIFIED):** inspected workspace listing/activation, token switch validation and offline-scoped account behavior. Cross-family negative authorization and invitation E2E tests remain required. See `logs/android.md`.

## IMP-0005 — Offline Android mutation queue and point ledger
- Producer / date: Android + Architecture / 2026-10-22. Status: **PROPOSED / ACK NEEDED** (requirements, not verified implementation).
- Change: offline task/points changes and delayed sync need authoritative server consistency without duplicate earnings/charges or cross-family writes.
- Consumers: Backend [ ]; Android [x]; Web [x]; Release [ ].
- Actions: define idempotency key, order, conflict/retry/error semantics and test cases; Android implement/store queue; Web display server-authoritative state; Release verify duplicate/offline/restore paths.
- **Web review 2026-10-22 (ACK of proposal; BLOCKED):** existing task API reviewed at `43e990ead`; waiting for Architecture/Backend idempotent replay and reconciliation contract. Do not claim offline-authoritative UI yet. See `logs/web.md`.

- **Android review 2026-10-22 (ACK of code, OPEN):** inspected SQLite queue, PointsRepository replay, Backend PointController/PointService idempotent UUID operation path. Server code contains duplicate protection, but phone retry/restart/reconciliation and offline tasks are not verified. Architecture must still formalize the broader replay/conflict contract. See `logs/android.md`.


## IMP-0006 — Unified task and reward calendar + acquisition time windows
- Producer / date / status: Architecture / 2026-10-22 / **PROPOSED; ACK NEEDED** (product goal agreed, Backend API/DB details awaiting consumer review).
- Current → target: task virtual dated schedule exists but only daily per-member GET; reward catalog currently lacks time-based acquisition schedule. Add bounded read-only unified TASK/REWARD_WINDOW calendar projection, reward availability mode/windows, workspace timezone strategy and final server-side purchase gate in both direct and approved-request paths. All legacy rewards remain ALWAYS by default; old reward update clients must preserve configured schedules.
- Breaking/compatibility: primarily additive DTO/API/Flyway **if implemented correctly**; JVM LocalDateTime vs new workspace timezone and old PUT reset behavior are explicit migration hazards. No task existing occurrence/ledger semantic changes.
- Consumers: Backend [x]; Web [ ]; Android [x]; Release [ ]; Architecture [x] (Backend ACK is source review/ownership, not final API compatibility or test acceptance).
- Consumer requirements: Backend owns service/schema/security/DTO and tests; Web owns calendar + manager editor + translated availability UX after current style milestone; Android owns Compose calendar, schedule display/editor after theme milestone and read-only offline view; Release independently checks migrations, tagged server and clients.
- Evidence: `docs/architecture/ADR-CAL-001.md`, `docs/coordination/requests/XTR-20261022-P-01.md`, `XTR-20261022-P-02.md`, `XTR-20261022-P-03.md`. Current source references TaskService.getMemberSchedule, TaskScheduleSlot, RewardDefinition/RewardService.
- **Backend ACK 2026-10-22:** received XTR-20261022-P-01; reviewed existing RewardService direct/request purchase transactions, reward DTO/entity, TaskService virtual day view, Workspace timezone absence and current migrations at `89cbf1e026815dc59d2b1fc5ab9ce06549382524`. Confirmed no reward time gate or unified calendar yet. Final timezone fallback, DST behavior, new DTOs and migration strategy require follow-up; **NO CODE/BUILD/TEST** in acknowledgment. See `logs/backend.md`.
- Tests/release gate: ONE_TIME/week windows, exact bounds, DST, tenant isolation, no ledger debit outside window, both purchase paths, existing task history/slots, old client compatibility, 2-family integration, Flyway and CI. **NO SOURCE/TEST/DEPLOY CLAIM**.

- **Android calendar consumer source review 2026-10-22 (ACK / BLOCKED):** Reviewed draft `feature/backend-calendar-rewards-v1` API at integration HEAD `b44c501224d9`: GET bounded calendar (62 days, 2500 events), GET/PUT reward availability, GET/PUT workspace calendar time-zone. Read-only TASK deadlines versus REWARD_WINDOW acquisition; time-only `scheduleOpenNow` never final eligibility, HTTP 409 time gate, UTC initial workspace zone; server authoritative. Android calendar work remains queued **after current Soft Family styling** and after Backend PR #4 merge/consumer contract acceptance. No Android API implementation, build, CI or device test; BETA has no new endpoint. See `docs/coordination/logs/android.md` on Android topic branch.

- **2026-12-27 task interval model update (IN_PROGRESS / consumer work pending):** user directed that a task always has a scheduled start/end interval, while its optional “complete by” deadline remains separate and follows the existing mandatory-task checkbox. Draft PR #75 implements Backend DTO/entity/service and Web calendar changes, plus an additive V56 migration; it is not merged and CI run #52155832549 was IN_PROGRESS at review. V56 must wait for the unresolved V53–V55 sequence in #72/#59. Web's new start/end controls currently use native `input type=time`, while the requested interaction is an hour/minute scrolling picker; calendar's disabled Add Event action must not appear as usable functionality. Android UI implementation is separately routed in [XTR-20261227-P-01](requests/XTR-20261227-P-01.md); the branch only changes Android strings. Backend/Web/Android consumer acceptance, targeted interval validation, migration tests, and exact-head CI remain pending. Do not claim compatibility or merge readiness from the PR's in-progress run.

## IMP-0007 — Media avatars, family cover and task icon inheritance
- Producer / date / status: Web → Backend + Architecture / 2026-10-22 / **PROPOSED; ACK NEEDED**. Extends IMP-0001; not implemented.
- Old → new: no verified generic media upload contract → additive backend-owned catalog/upload/storage/asset-assignment API for member/account avatars, people-group avatars, task group/category icons, task-level override with category inheritance, and workspace family cover + optional workspace avatar.
- Consumers: Backend [x]; Architecture [x]; Web [x]; Android [ ]; Release [ ]. Web [x] means initiating request / required visual contract acknowledged, **not deployed**.
- Required decisions: account-global vs member-in-workspace avatar, MemberGroup vs WorkNode/group/category, workspace media authorization, curated catalog IDs, file storage/backups/cache, derived effective image semantics and older client compatibility.
- **Backend review 2026-10-22 (ACK SCOPE, DESIGN BLOCKED):** read XTR-W-01; agrees to own implementation after Architecture media ADR and storage/release safety decisions. No code/schema/API acceptance or deployment implied. See Backend journal.
- **Backend-to-Architecture handoff 2026-10-22:** `XTR-20261022-B-01` requests an explicit media ADR and Release storage/backup review; do not infer that Backend selected a storage provider or completed upload code.
- Web review: approved Soft Family designs and task/category icon inheritance UX. **Backend receives XTR-20261022-W-01**; its chat must fetch and acknowledge independently, with Architecture ADR before final API/DB commitment.
- Evidence: `docs/coordination/requests/XTR-20261022-W-01.md`, related IMP-0001.
- Tests/release gate: cross-family isolation, inherited/overridden images, upload validation/EXIF stripping, default catalog and fallbacks, migration/backup and backward compatibility. No Backend implementation, CI or deployment yet.

- **Backend producer update 2026-10-22:** implementation underway in [draft PR #4](https://github.com/o-kobylianskyi/family-points/pull/4) on `feature/backend-calendar-rewards-v1`; initial Maven/PostgreSQL Testcontainers CI successful at `6b11bbf6`. Separate API draft `docs/api/REWARD_CALENDAR_V1.md` lives on feature branch. Flyway V35, direct and approved-request gates, bounded calendar and explicit time zone have been committed but **not merged or deployed**. Web/Android/Architecture/Release consumer ACK, broad tenant-negative/DB upgrade/device tests remain pending. Backend journal contains exact evidence. Do not assume endpoints exist on integration branch.

- **Backend CI follow-up 2026-10-22:** draft PR #4 source `3199c03` now passes Java 21/Maven/PostgreSQL Testcontainers tests, including clean Flyway V35 schema and calendar tenant negative unit checks (run 39854939259). Also passes Web and Compose jobs; Android remained running on observation. Still unmerged/not deployed; consumer review remains open. `RewardDefinitionResponse.availabilityMode` was added as compatible catalog hint; `GET .../availability` remains time-only authoritative status.

- **Backend PR #4 security follow-up 2026-10-22:** `a83563e` prevents non-manager metadata reads of inactive rewards from the draft availability route; added a regression unit test. Prior source `3199c03` had all CI jobs success; new-source CI running when checked. Consumer and Release review remains open; no merge or BETA deploy.

- **Architecture ADR 2026-10-23:** Published [ADR-MEDIA-001](../architecture/ADR-MEDIA-001.md): v1 workspace-owned private media; separate family cover/icon, member avatar, people group icon, WorkNode category icon and task icon override/inheritance; sanitized JPG/PNG/WebP, secure per-target read/upload/binding, and PostgreSQL metadata+BYTEA image variants. Backend may begin design/implementation under XTR-W-01; Web/Android/Release must still ACK contract, DB backup/quota/safety and accept actual tests. **No media API/database implementation or deploy yet.**

- **Backend progress 2026-10-23:** [draft PR #5](https://github.com/o-kobylianskyi/family-points/pull/5) implements initial PostgreSQL media upload/bind/read; **not ready for integration or deployment**. Source `9b26b56`; needs WebP, scoped group permission audit, two-family negative tests, storage quotas/GC, verified CI and consumer/release sign-off. **IMPORTANT:** both calendar PR #4 and media PR #5 currently use Flyway V35 on separate branches; one migration must be renumbered before either subsequent merge, to preserve Flyway history.

- **Backend Flyway correction 2026-10-23:** PR #5 media migration **renamed to V36** (`e317094`) to reserve V35 for calendar PR #4; negative security/upload unit tests added at `e7e18bc`. Merge order/calendar schema compatibility still requires integration smoke on a branch containing BOTH migrations and Release review.

- **Architecture implementation packet 2026-10-23:** [Backend XTR-P-01](requests/XTR-20261023-P-01.md), [Web XTR-P-02](requests/XTR-20261023-P-02.md), [Android XTR-P-03](requests/XTR-20261023-P-03.md), [Release XTR-P-04](requests/XTR-20261023-P-04.md). Media PR #5 @ `e7e18bc` passed full CI run 39863949599 but remains DRAFT/UNMERGED/UNDEPLOYED. Media V36 now avoids calendar V35 collision (must test combined migration and merge order). Private per-target access, WebP/catalog binaries, DTO and cleanup remain open; Web's 11 static reference WebPs are separate from Backend API and absent in Git. ACK checkboxes unchanged pending actual reviews.

- **Backend PR #5 security progress 2026-10-24:** current draft source `ee313fb` adds scoped media upload, 100 MiB PostgreSQL blob quota, versioned removal, active targets and guarded effective metadata. 2a12cfe intermediate Java CI failure was stale test authorization mocks, adjusted in 3a89f2b; latest SHA CI needs confirmation. All Web/Android/Release ACK, full tenant-negative and V35/V36 combined upgrade remain pending. No merge/deploy.

## IMP-0008 — Starter workspace generation and task/reward template library

**CURRENT STATUS OVERRIDE 2026-10-24: AFTER_INTERIM_BETA / ON HOLD.** User froze new global initiatives until interim BETA. Do not start XTR-20261024-P-01..04 or create implementation PRs now. Architecture is preserved for later; the impact is not closed or cancelled.
- **Producer / date / status:** Architecture / 2026-10-24 / **PROPOSED; CONSUMER ACK NEEDED**. User requested re-usable task templates, initial family/group/task/reward structure, reward groups and selectable options. Exact pack content/counts are examples pending content review.
- **Existing → target:** first-family service currently provisions Workspace, first owner, roles and POINTS only; TaskSuggestionController is member suggestion flow and SIMPLE/NORMAL/HARD task presets only economics. Add read-only global template catalog, optional wizard and add-later library, preview/editor/mapping and tenant-transactional confirmed import. Existing user data untouched on re-run; no implicit ledger, purchases, real members or user accounts. Private reusable templates follow in Phase 2.
- **Domain / compatibility:** distinct MemberGroup, WorkNode(GROUP/TASK), RewardCategory, TaskDefinition, RewardDefinition. Backend needs safe task-to-folder import path. Stable versioned template codes, localized text, catalog icon keys, dependency remapping and provenance, idempotency, scoped ACL. Do not claim inheritance of pending calendar/media endpoint work.
- **Consumers:** Backend [ ]; Web [ ]; Android [ ]; Release [ ]; Architecture [x] (Architecture design recorded; others not yet source-reviewed).
- **Tasks:** [B XTR-20261024-P-01](requests/XTR-20261024-P-01.md), [W -02](requests/XTR-20261024-P-02.md), [A -03](requests/XTR-20261024-P-03.md), [R -04](requests/XTR-20261024-P-04.md). Architecture [ADR-TEMPLATES-001](../architecture/ADR-TEMPLATES-001.md), prior [onboarding plan](../MULTI_FAMILY_ONBOARDING_PLAN.md).
- **Test/release:** empty first family/skip/resume, existing family select one or bundle, parent-member mapping, cross-family deny, competing import requests, idempotent retries and duplicate detection, reward task prerequisites by key, historical data untouched, no ledger credit/debit, four languages, migration/rollback, client tests and separate Release approval. **No implementation/CI/deploy is implied by this impact registration.**

## IMP-0009 — Workspace-owned data reset, credential revalidation and onboarding restart

**CURRENT STATUS OVERRIDE 2026-10-24: AFTER_INTERIM_BETA / ON HOLD.** User froze new global initiatives until interim BETA. Do not start XTR-20261024-P-05..08 or add family-data deletion/reset API/Flyway/UI during the current release. Preserve safety design for later; the impact is not cancelled. Genuine current security/data-loss defects are separate release blockers.
- **Producer / date / status:** Architecture / 2026-10-24 / **PROPOSED, ACK NEEDED**; user requested admin family reset with checklist of data cleared/preserved, current password verification and ability to restart original template/setup wizard.
- **Old → new:** current Settings page supports password/accounts, but no family data reset API, preview, dependent delete planner or offline reset version. Proposed privileged, reauthenticated, dry-run reviewed, workspace-scoped clear/zero with explicit dependency masks, preserved Workspace/owner identity, ledger coherence and secure audit. Global UserAccount and other workspaces never deleted.
- **Consumers:** Backend [ ]; Web [ ]; Android [ ]; Release [ ]; Architecture [x] (design drafted, no tests).
- **Security:** fresh actor password or equivalent Google reauth; one-use TTL challenge bound to preview/scope/workspace generation, typed family-name confirmation and server-side membership/permission recheck. Reject children and other family admins; rate-limit; no plaintext password in logs.
- **Data impact:** TaskDefinition/WorkNode/TaskInstance/history; RewardCategory/RewardDefinition/purchases/obligations; MemberGroup, group/member links; member/group point and reputation ledgers; economy settings; invitations; managed devices; uploaded media bindings; only supported combinations shown in UI after FK dependency tests. Balance reset with history retained uses auditable adjustments, not silent field overwrite.
- **Sync/compatibility:** increment workspaceDataGeneration epoch on completion, invalidate/reset affected caches and stale Android offline mutations; preserve unrelated families; **reset never silently disables on-device Device Owner restrictions**. When restart requested, set setup draft and open existing ADR-TEMPLATES-001 onboarding; keep admin alive and safe template re-import provenance.
- **Handoffs:** [B XTR-20261024-P-05](requests/XTR-20261024-P-05.md), [W -06](requests/XTR-20261024-P-06.md), [A -07](requests/XTR-20261024-P-07.md), [R -08](requests/XTR-20261024-P-08.md); [ADR-FAMILY-RESET-001](../architecture/ADR-FAMILY-RESET-001.md).
- **Release gate:** side-effect-free preview, explicit password checks, idempotent execution and rollback, tenant/owner survival, FK integrity, device/reward entitlement handling, exact count preview and backup/retention policy verified only on disposable test data. No live purge, migration or deployment authorized.

## Template for each next impact
```md
## IMP-000X — Summary
- Producer / date / status:
- Old → new contract; breaking or compatible:
- Consumers: Backend [ ]; Web [ ]; Android [ ]; Release [ ]; Architecture [ ] (only affected)
- Consumer review + exact SHA / date / action:
- Evidence: ADR, issue, PR, commit:
- Tests, migration, rollback, release gate:
```

Never remove an unresolved item to tidy the register. Close only after affected consumers acknowledge and required verification is evidenced.


## 2026-10-31 — IMP-0009 Backend point mutation transaction fence
- Baseline: main `fec9cfb927e1b8f1a3446cb55ec005d28908de8f`. Existing epoch header, payloads and epoch-zero compatibility remain unchanged.
- PointController's five HTTP mutation routes explicitly forward the submitted epoch to a transactional PointMutationService. The family lock and epoch check precede member locks, offline idempotency lookup and point posting; reads remain on PointService.
- Scope excludes internal task/reward/group ledger writes. Execute remains disabled; full writer integration and consumer/Release acceptance remain blockers under IMP-0009.
- PostgreSQL coverage uses real Spring proxies, JpaTransactionManager and ledger repositories; cloud CI is required before claiming PASS. No schema change, deployment or real-family reset.

## 2026-10-31 — IMP-0009 task/reward service transaction fencing
- Existing client epoch header and epoch-zero compatibility remain unchanged. TaskService (21 writes), RewardService (10, including obligation refresh), task reward negotiation (5), availability update and generation now take the family fence inside their transaction before domain access.
- Client-originated service calls use the original request header, never a freshly read epoch as proof. No-request ordinary writes remain compatible only at epoch zero; explicit server-derived generation/deadline paths lock current state and reload entities. HTTP-triggered system paths still validate the submitted header.
- Deadline scanning uses one transaction per workspace including candidate reads and penalty posting, covering scheduler same-bean invocation. Read-triggered obligation refresh locks current state without requiring a mutation header on GET.
- API bodies, permissions and database schema unchanged; constructor changes are internal. Full writer coverage (slots, groups, exchanges, templates, media and other direct repository paths), final reset dependency/reauth/execute acceptance and consumer/Release sign-off remain OPEN. No deploy or reset.

## 2026-10-31 — IMP-0009 task/reward fence verification evidence
- Backend source `701ad3ac` verified at compatible `03f12893c4cfa3f6d756ca362188ed2abadf0c78`; all-green Actions 41213010771, backend 269 PASS. Actual service/JPA transaction, rollback, stale replay, cross-family progress and background reload evidence recorded in Backend journal.
- This is Backend source/CI acceptance of this bounded package, not closure of IMP-0009: remaining direct/upstream writers, complete execute/financial/reauth contract, client/QA/Release acceptance and deployment remain OPEN.

## 2026-10-31 — IMP-0009 slot/exchange/ledger transaction fence
- Baseline `65e6726db369190e19ed06e50b5c69dca60466c3`. Add family-first guards for 18 write entries: three schedule-slot routes, four exchange operations, ten point postings and reputation add. Existing API bodies, epoch header/legacy-zero behavior and permissions stay unchanged; no migration.
- Internal ledger calls at nonzero epoch require proof captured for the same family in their active parent transaction. HTTP always checks original header. Proof follows transaction suspension/resumption and is cleared after commit/rollback; current DB epoch is not a client-proof replacement.
- Reload detached penalty currency within the scoped workspace before ledger insert. PostgreSQL tests cover automatic exchange atomicity, slot+audit rollback, proof lifetime/suspension/family scope and real background point/reputation penalties.
- Remaining writers/outer lock order are listed in requests/BKL002_REMAINING_WRITER_AUDIT_20261031.md. Full reset and consumer/QA/Release acceptance remain OPEN. No real-data reset or deploy.

## 2026-10-31 — IMP-0009 slot/exchange/ledger CI evidence
- Source `fc4fa54b`, exact all-green Actions 41231246497; Backend 280 PASS. Proof expiry, suspension/resumption, same-family isolation, original HTTP header validation, two-currency rollback, slot/audit atomicity and background point/reputation penalties verified on disposable PostgreSQL.
- This accepts the bounded Backend source/CI package only. Remaining direct/upstream writers, complete reset authorization/dependency/execute semantics and client/QA/Release/deployment acceptance remain OPEN.

## 2026-10-31 — IMP-0009 / IMP-0004 broad remaining-writer package
- Baseline `bcb58e39743a37c04481a2d129954ad9c25b4466`; groups/group ledger/roles, economy and lazy currency backfill/forms, template CRUD/import/activation, media, task suggestions, member/config/timezone edits and startup/default-role work now share family-first fences. Adds missing outer transactions before direct SQL/repository writes; template activation is fenced before idempotency claims and nested task/reward calls.
- Server-derived currency/default-role/backfill operations lock and reload current state, preserving GET and new-family provisioning semantics. Client edits continue checking their original epoch. Legacy bridge reloads scoped records instead of recreating from detached inputs; startup migration processes one locked family transaction at a time.
- Security repair under existing multi-family invariant: RoleCatalogAuthorizationService uses selected-family membership, not the legacy account's default-family role. Workspace member removal no longer disables the GLOBAL account; scoped member inactivity revokes that family access while unrelated families/auth survive. No re-enabling of previously disabled accounts.
- No API body/schema changes. Consumer/security/QA/Release acceptance of these repaired auth-edge behaviors remains a deployment blocker pending evidence. Auth/invitation/join lifecycles and reset metadata/reauth/execute policy still need explicit final review; full reset remains disabled. No real data reset/deploy.

## 2026-10-31 — IMP-0009 / IMP-0004 broad package verification; IMP-0008 / IMP-0007 Designer contract
- Exact source `cda7e8a0`, all-green Actions 41232509336, Backend 295 PASS. Actual selected-family role denial/grant and two-family global-account survival regression evidence recorded in Backend journal; consumer/security/DEV/Release acceptance still required.
- Existing economy/media source contract is now docs/api/DESIGNER_ECONOMY_MEDIA_V1_CONTRACT.md: versioned nullable examples, explicit draft/persist/activation, exact current media targets, 18 SVG keys, ACL/version/error rules. No new DTO/schema or speculative reward-media binding implementation. Designer/Web/Android/QA consumer review remains OPEN under issue #17.
- This does not close full reset or authorize deployment/deletion. Remaining auth/join/invitation/reset metadata and destructive-operation policy/acceptance gates are listed in the Backend journal.

## 2026-10-31 — IMP-0009 / IMP-0004 invitation and reset freshness edges (CI pending)
- Baseline a0f2078; reviewed shared-main changes through 713173e. Manager invitation/join/email issue/account CRUD and member-link writes now fence the target family transaction. Public token/code acceptance discovers target without row locks, locks current family state, then revalidates retained authority before writes; a joining account has no target-family client epoch. This preserves token semantics, not authorization for reset.
- Prepare/confirm/challenge fence before operation locks. Persistent REQUIRES_NEW reauth budget runs BEFORE family locking; nested same-family fenced challenge fails 409 RESET_REAUTH_NEW_TRANSACTION_REQUIRED before invoking the limiter.
- BREAKING stored-preparation semantics: reset-content-v2 hashes scoped row contents, epoch, selected categories and FK metadata rather than counts. Existing v1 preparations must be recreated with a NEW operation ID; confirmation/challenge reject stale content even when counts match. DTO shapes unchanged; all reset execution stays disabled. Consumer/QA/Release review remains a deployment blocker.
- Snapshot follows direct family/workspace columns and FK descendants; excludes global credentials, immutable media blobs (scoped asset hash represents bytes), reset protocol/reauth state and Flyway bookkeeping. It deliberately fingerprints a conservative whole-family scope independent of selected deletion categories. It is NOT a deletion plan, complete policy approval or a replacement for execute-time authorization/verification.
- Global password/email/OAuth self-service remains outside family reset. Existing family-admin global-account credential controls still require a separate multi-family authorization/policy audit; adding epoch guards does not resolve that policy. No real data reset, migration or deployment.

## 2026-10-31 — IMP-0009 / IMP-0004 invitation/reset edge CI evidence
- Exact tested SHA `4d88716a9cde33a15a7f94867ee02d2a69b613c3`; [Actions 41234461782](https://github.com/o-kobylianskyi/family-points/actions/runs/41234461782) all four jobs SUCCESS. Backend: 313 tests, zero failures/errors/skips; 39 actual Spring/JPA/PostgreSQL transaction scenarios.
- Tests verify conservative content-v2 same-count/indirect edits, cross-family/global-credential exclusions, protocol stability, family-before-token row ordering, revoked/rotated authority after wait, one-use invitation and other-family membership preservation, persisted failed-password limits and nested same-family fence rejection.
- This is bounded Backend source/CI acceptance. IMP-0009 remains OPEN; v1 preparation invalidation needs consumer review, global-account admin credential policy and execute authorization/deletion/financial/owner/Google-proof/DEV/QA/Release gates are not closed. No data reset or deploy.

## 2026-10-31 — IMP-0009 bound password-proof lifecycle (source; CI pending)
- Baseline 0df2d812, concurrent QA/Web/Android/Designer changes through e4b0e05a reviewed and preserved. ACK Designer cross-client acceptance matrix and QA request for scoped transaction evidence; runtime/consumer acceptance remains OPEN.
- V45 additive proof binding columns: data_epoch, snapshot_digest, requested_by_member_id, credential_fingerprint; complete bindings or legacy-all-NULL only, no cascade to global identities. Existing V43 proof rows remain audit records but cannot be consumed. A confirmed operation already holding an old challenge requires NEW operationId + prepare/confirm/challenge; no automatic replacement.
- Password challenge HTTP request/response unchanged; service rereads current enabled global account and active scoped membership, verifies fresh database password, binds proof to operation/actor/member/family/content/epoch/current credential and five-minute database wall-clock expiry. Credential SHARE lock prevents concurrent password/disable commit during proof transaction; independent family proof reads can share it.
- Internal consumption verifies bindings/current content/credential/wall clock and atomically marks consumed under family -> operation -> account SHARE -> challenge locks. It is MANDATORY and rollbackable with the eventual caller transaction; repeat/concurrent use cannot both succeed.
- Secret stays INTERNAL; HTTP returns no secret and execute remains423. No approved owner/deletion/financial/Google proof transport policy is invented. This is not deletion authorization; future executor must separately enforce owner/role/policy, consume proof and perform all writes/audit/epoch atomically. Consumer/security/QA/Release review and deployment/migration gates remain blockers.
- No real family reset, schema migration on live data, email send or deployment.

## 2026-10-31 — IMP-0009 bound proof CI acceptance and policy handoff
- Exact tested SHA `b4f62fc9bd13b9c9aec223619f016bac2f7ebcc7`; [GitHub Actions 41249950772](https://github.com/o-kobylianskyi/family-points/actions/runs/41249950772) all four jobs SUCCESS. Backend: 329 tests, zero failures/errors/skips; PointMutationTransactionPostgresTest: 54 PASS. WorkspaceResetProofUpgradePostgresTest: 1 PASS, V44->V45 preservation/constraints/repeat-migrate no-op.
- Bounded internal proof binding/one-use/rollback/wall-clock/current credential and same-global-account two-family concurrency now source+CI verified. Current HTTP response still exposes no secret and execute is423.
- QA write-path matrix and actual70-table/156-FK inventory published; XTR-20261031-B-01 routes specific owner/retention/global-credential/financial/dependency/proof transport decisions to Architecture. No accepted owner assignment, delete plan, consumer/runtime sign-off or new deployment permission inferred.
- V45 requires independent Release migration/rollback gate; legacy unbound challenge rows remain preserved and unconsumable. No live migration/reset/mail/deploy.

## 2026-11-01 — IMP-0008 / Issue18 Backend intake and concrete integration repairs (CI pending)
- ACK Architecture Issue18 current API inventory/state proposal first, then shared Web/Android wizard; user approved pickup. Fresh-family onboarding is independent of disabled reset; no speculative setup migration or existing-family overwrite.
- Source audit: creation provisions family/admin/roles/currencies only, no durable setupState; MemberGroup is people membership, WorkNode GROUP has entity/repository but no public folder CRUD or task-folder DTO binding. Import max100 distinct catalog codes, dedupes scoped code and preserves overrides; activation duplicate key returns409 and has no outcome receipt. These limitations must not be advertised as resumable wizard support.
- Fix existing CORS integration: explicitly allow Idempotency-Key required by existing activation endpoints, preserving exact origin/header allowlists. Fix returned REWARD draft enum values TIME->TIME_BASED, ITEM->STANDARD; preserve already valid domain kinds, explicit duration/zero/custom price; unknown non-null kind422. Catalog/private definitions unchanged; no automatic pricing or persistence.
- Shared-contract correction requires Web/Android/Designer consumer review; deployment acceptance remains BLOCKED pending evidence. JSON field names unchanged. Existing missing price in primitive-int RewardDefinitionRequest still requires explicit caller review; proposed setup contract must distinguish omitted from deliberate zero at server boundary.
- Source/tests only; no schema migration, live family creation/reset, deployment or messages to other tracks. Exact onboarding API inventory and proposed state/receipt contract will be published in this batch.
