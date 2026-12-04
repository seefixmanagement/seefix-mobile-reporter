# Graph Report - seefix-mobile-reporter  (2026-10-16)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 988 nodes · 2540 edges · 66 communities (43 shown, 23 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c0d41ff7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- new-report.page.ts
- local-report.page.ts
- report-sync.service.ts
- auth.api.service.ts
- report-outbox.spec.ts
- LocalDbService
- package.json
- report-detail.page.ts
- app
- new-report.page.spec.ts
- @ionic/angular
- mapHttpError
- report.model.ts
- dependencies
- home.page.ts
- auth.service.spec.ts
- reports.store.ts
- rxjs
- ApiClient
- ReportDetailPage
- app-resume.service.ts
- auth.service.ts
- AuthService
- my-reports.page.ts
- devDependencies
- account-validators.ts
- session.store.ts
- normalizeOtp
- report.mapper.ts
- @angular/core
- NotificationsStore
- ExampleInstrumentedTest.java
- scripts
- SessionStore
- reports.fixture.ts
- options
- cancel-report-sheet.component.ts
- SecureTokenStorage
- notifications.api.service.ts
- ReportsStore
- MyReportsPage
- NotificationsPage
- HomePage
- architect
- serve
- ci
- development
- RegisterPage
- LaunchPage
- ProfilePage
- production
- options
- eslint.config.js
- timeline-step.spec.ts
- tabs.routes.ts
- build
- MainActivity.java
- capacitor.config.ts
- environment.prod.ts

## God Nodes (most connected - your core abstractions)
1. `@angular/core` - 87 edges
2. `SessionStore` - 47 edges
3. `mapHttpError()` - 47 edges
4. `@ionic/angular` - 42 edges
5. `rxjs` - 35 edges
6. `NewReportPage` - 34 edges
7. `@angular/common` - 31 edges
8. `AuthService` - 30 edges
9. `ReportOutboxStore` - 27 edges
10. `LocalDbService` - 25 edges

## Surprising Connections (you probably didn't know these)
- `filledPage()` --calls--> `NewReportPage`  [EXTRACTED]
  src/app/features/reports/new-report/new-report.page.spec.ts → src/app/features/reports/new-report/new-report.page.ts
- `VerifiedIdentity` --references--> `AuthUser`  [EXTRACTED]
  src/app/core/auth/verified-identity.store.ts → src/app/core/models/auth.model.ts
- `relaunchOffline()` --indirect_call--> `authErrorInterceptor()`  [INFERRED]
  src/app/core/auth/auth.service.spec.ts → src/app/core/http/auth-error.interceptor.ts
- `relaunchOffline()` --indirect_call--> `authInterceptor()`  [INFERRED]
  src/app/core/auth/auth.service.spec.ts → src/app/core/http/auth.interceptor.ts
- `NewReportPage` --implements--> `HasPendingChanges`  [EXTRACTED]
  src/app/features/reports/new-report/new-report.page.ts → src/app/features/reports/new-report/pending-changes.guard.ts

## Import Cycles
- None detected.

## Communities (66 total, 23 thin omitted)

### Community 0 - "new-report.page.ts"
Cohesion: 0.05
Nodes (22): @capacitor/camera, BuildingDto, FacilityLocationDto, ItemsResponse, ReferenceApiService, ReferenceStore, delay(), GpsFix (+14 more)

### Community 1 - "local-report.page.ts"
Cohesion: 0.06
Nodes (22): LocalReportPage, DRAFT_PREFIX, draftEntriesFor(), DraftPhoto, DraftRecord, emptyRecord(), meta(), OTHER_LOCATION (+14 more)

### Community 2 - "report-sync.service.ts"
Cohesion: 0.08
Nodes (28): @angular/common, @angular/platform-browser, appConfig, routes, APP_ENVIRONMENT, AppEnvironment, connectivityInterceptor(), ConnectivityService (+20 more)

### Community 3 - "auth.api.service.ts"
Cohesion: 0.10
Nodes (21): AccountApiService, AuthApiService, publicContext(), ChangeEmailRequest, ChangeEmailResponse, ChangePasswordRequest, ConfirmEmailChangeRequest, MessageResponse (+13 more)

### Community 4 - "report-outbox.spec.ts"
Cohesion: 0.09
Nodes (20): LocalEntry, CREATED, failPostWith(), launch(), nextRequest(), OTHER_REPORTER, REPORTS_URL, saveTwoPhotoReport() (+12 more)

### Community 5 - "LocalDbService"
Cohesion: 0.11
Nodes (10): sha256(), VerifiedIdentity, VerifiedIdentityStore, LocalDbError, LocalDbService, settle(), StorageFullError, toStorageError() (+2 more)

### Community 6 - "package.json"
Cohesion: 0.08
Nodes (24): author, description, engines, node, name, private, version, @angular/build (+16 more)

### Community 7 - "report-detail.page.ts"
Cohesion: 0.15
Nodes (19): PRE_REVIEW_STATUSES, DetailCardComponent, ReportStatusChipComponent, AGENT_STATUS_LABELS, humanize(), isAgentActive(), isAssessmentInProgress(), REVIEW_DECISION_LABELS (+11 more)

### Community 8 - "app"
Cohesion: 0.09
Nodes (23): setParserOptionsProject, setParserOptionsProject, prefix, projectType, root, schematics, sourceRoot, cli (+15 more)

### Community 9 - "new-report.page.spec.ts"
Cohesion: 0.16
Nodes (8): vitest, OTP_COOLDOWN_MS, deliver(), filledPage(), nextRequest(), waitingItem(), navControllerStub(), REPORTER_USER

### Community 10 - "@ionic/angular"
Cohesion: 0.17
Nodes (9): @ionic/angular, accountRoutes, HasPendingChanges, pendingChangesGuard(), SuccessScreenComponent, ConfirmOptions, ConfirmService, SuccessScreenOptions (+1 more)

### Community 11 - "mapHttpError"
Cohesion: 0.11
Nodes (7): normalizeEmail(), mapHttpError(), ChangeEmailPage, ChangePasswordPage, ForgotPasswordPage, LoginPage, ResetPasswordPage

### Community 12 - "report.model.ts"
Cohesion: 0.11
Nodes (18): AgentStatus, AgentStatusResponse, HumanReview, MaintenanceReviewDto, ReportAssessment, ReportDetail, ReportImageDto, ReportRecordDto (+10 more)

### Community 13 - "dependencies"
Cohesion: 0.10
Nodes (21): dependencies, @angular/common, @angular/compiler, @angular/core, @angular/forms, @angular/platform-browser, @angular/router, @aparajita/capacitor-secure-storage (+13 more)

### Community 14 - "home.page.ts"
Cohesion: 0.22
Nodes (5): NotificationDto, NotificationNavigator, EmptyStateComponent, LoadingStateComponent, NotificationItemComponent

### Community 15 - "auth.service.spec.ts"
Cohesion: 0.18
Nodes (14): bootstrapWith(), expectMe(), loginFlow(), relaunchOffline(), verifiedOnce(), failApiRequest(), failWith(), ACTIVE (+6 more)

### Community 16 - "reports.store.ts"
Cohesion: 0.16
Nodes (11): ActiveReportResponse, CancelReportResponse, CreateReportResponse, ReportListResponse, ReportSummary, NewReportPayload, REPORT_LIST_MAX, ReportsApiService (+3 more)

### Community 17 - "rxjs"
Cohesion: 0.24
Nodes (7): rxjs, AuthFlowStore, emailValidator(), OtpPurpose, authRoutes, RESET_REQUESTED_COPY, createCooldownTimer()

### Community 18 - "ApiClient"
Cohesion: 0.18
Nodes (4): AppComponent, BlankPage, ApiClient, toParams()

### Community 20 - "app-resume.service.ts"
Cohesion: 0.15
Nodes (7): @capacitor/app, @capacitor/network, ionicons, MAIN_SCREENS, registerAppIcons(), AppResumeService, ACTIVE

### Community 21 - "auth.service.ts"
Cohesion: 0.17
Nodes (10): roleDenied(), ApiErrorBody, AppError, AppErrorKind, CODE_COPY, ERROR_COPY, parseRetryAfter(), SESSION_ENDING_CODES (+2 more)

### Community 22 - "AuthService"
Cohesion: 0.22
Nodes (4): AuthService, bootstrapFailureNotice(), LocalDataNotDeletedError, AuthUser

### Community 23 - "my-reports.page.ts"
Cohesion: 0.16
Nodes (4): ReportFilter, ActiveReportBannerComponent, ReportFabComponent, ReportListItemComponent

### Community 24 - "devDependencies"
Cohesion: 0.13
Nodes (15): devDependencies, @angular/build, @angular/cli, @angular/compiler-cli, angular-eslint, @angular/language-service, @capacitor/assets, @capacitor/cli (+7 more)

### Community 25 - "account-validators.ts"
Cohesion: 0.27
Nodes (10): @angular/forms, EMAIL_PATTERN, matchingFields(), OTP_PATTERN, otpValidator(), PASSWORD_MAX_BYTES, PASSWORD_MIN_CHARS, passwordErrorText() (+2 more)

### Community 26 - "session.store.ts"
Cohesion: 0.33
Nodes (7): @angular/router, reporterOnly, authGuard(), safeReturnUrl(), REPORTER_ROLE, guestGuard(), reporterRoleGuard()

### Community 27 - "normalizeOtp"
Cohesion: 0.15
Nodes (3): normalizeOtp(), ConfirmEmailPage, VerifyEmailPage

### Community 28 - "report.mapper.ts"
Cohesion: 0.24
Nodes (10): ActiveReportDto, ReportDetailResponse, cancelledScreening, sameTimeRank(), toActiveReport(), toCancellation(), toReportDetail(), toReportSummary() (+2 more)

### Community 29 - "@angular/core"
Cohesion: 0.24
Nodes (5): @angular/core, ConnectivityState, ConnectivityBannerComponent, COPY, NotificationBellComponent

### Community 32 - "scripts"
Cohesion: 0.17
Nodes (12): scripts, build, cap:open, cap:sync, ionic_serve, lint, ng, start (+4 more)

### Community 34 - "reports.fixture.ts"
Cohesion: 0.26
Nodes (9): filterReports(), FACILITY_ISSUE_SCREENING, HUMAN_NO_ACTION_SCREENING, PENDING_SCREENING, PENDING_SUMMARY, REPORT_3_DETAIL, REPORT_3_SUMMARY, REPORT_4_DETAIL (+1 more)

### Community 35 - "options"
Cohesion: 0.18
Nodes (11): options, assets, browser, index, inlineStyleLanguage, outputPath, polyfills, scripts (+3 more)

### Community 36 - "cancel-report-sheet.component.ts"
Cohesion: 0.20
Nodes (4): CANCEL_REASON_MAX, CANCEL_REASON_MIN, CancelReportSheetComponent, CancelSheetRole

### Community 37 - "SecureTokenStorage"
Cohesion: 0.31
Nodes (3): @aparajita/capacitor-secure-storage, @capacitor/core, SecureTokenStorage

### Community 38 - "notifications.api.service.ts"
Cohesion: 0.28
Nodes (4): NotificationListResponse, NotificationReadAllResponse, NotificationReadResponse, NotificationsApiService

### Community 43 - "architect"
Cohesion: 0.29
Nodes (7): architect, extract-i18n, lint, builder, builder, options, lintFilePatterns

### Community 44 - "serve"
Cohesion: 0.33
Nodes (6): serve, prebundle, builder, configurations, defaultConfiguration, options

### Community 45 - "ci"
Cohesion: 0.33
Nodes (6): test, progress, watch, ci, builder, configurations

### Community 46 - "development"
Cohesion: 0.33
Nodes (6): development, buildTarget, extractLicenses, namedChunks, optimization, sourceMap

### Community 50 - "production"
Cohesion: 0.40
Nodes (5): production, budgets, buildTarget, fileReplacements, outputHashing

### Community 51 - "options"
Cohesion: 0.40
Nodes (5): options, buildTarget, setupFiles, tsConfig, options

### Community 52 - "eslint.config.js"
Cohesion: 0.40
Nodes (4): angular, tseslint, angular-eslint, typescript-eslint

### Community 56 - "build"
Cohesion: 0.50
Nodes (4): build, builder, configurations, defaultConfiguration

## Knowledge Gaps
- **15 isolated node(s):** `@angular/build`, `@angular/cli`, `@angular/compiler`, `@angular/compiler-cli`, `@angular/language-service` (+10 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 348 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@angular/core` connect `@angular/core` to `new-report.page.ts`, `local-report.page.ts`, `report-sync.service.ts`, `auth.api.service.ts`, `report-outbox.spec.ts`, `LocalDbService`, `package.json`, `report-detail.page.ts`, `new-report.page.spec.ts`, `@ionic/angular`, `home.page.ts`, `auth.service.spec.ts`, `reports.store.ts`, `rxjs`, `ApiClient`, `app-resume.service.ts`, `auth.service.ts`, `my-reports.page.ts`, `account-validators.ts`, `session.store.ts`, `cancel-report-sheet.component.ts`, `SecureTokenStorage`, `notifications.api.service.ts`, `tabs.routes.ts`?**
  _High betweenness centrality (0.163) - this node is a cross-community bridge._
- **What connects `@angular/build`, `@angular/cli`, `@angular/compiler` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `new-report.page.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05352112676056338 - nodes in this community are weakly interconnected._
- **Why does `mapHttpError()` connect `mapHttpError` to `local-report.page.ts`, `report-sync.service.ts`, `auth.api.service.ts`, `report-detail.page.ts`, `@ionic/angular`, `home.page.ts`, `reports.store.ts`, `rxjs`, `ApiClient`, `ReportDetailPage`, `auth.service.ts`, `AuthService`, `account-validators.ts`, `normalizeOtp`, `report.mapper.ts`, `NotificationsStore`, `cancel-report-sheet.component.ts`, `ReportsStore`, `NotificationsPage`, `RegisterPage`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `local-report.page.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.055288461538461536 - nodes in this community are weakly interconnected._
- **Why does `@ionic/angular` connect `@ionic/angular` to `new-report.page.ts`, `local-report.page.ts`, `report-sync.service.ts`, `cancel-report-sheet.component.ts`, `package.json`, `report-detail.page.ts`, `new-report.page.spec.ts`, `home.page.ts`, `rxjs`, `ApiClient`, `app-resume.service.ts`, `auth.service.ts`, `tabs.routes.ts`, `my-reports.page.ts`, `account-validators.ts`, `session.store.ts`, `@angular/core`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Should `report-sync.service.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08282828282828283 - nodes in this community are weakly interconnected._