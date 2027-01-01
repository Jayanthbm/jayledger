# Deep Codebase Audit — Jmoney Ecosystem

> Status: **Read-only audit** (no source code modified)  
> Use the checkboxes below to select what to include in `3.1.0 (13)` vs. defer or skip.  
> Previously planned items are already tracked in [PLATFORM_PARITY_AND_VERSIONING_PLAN.md](./PLATFORM_PARITY_AND_VERSIONING_PLAN.md).

---

## 1. `jayledger` (React Native / Expo)

Baseline verified: `tsc --noEmit` (0 errors) · `eslint` (0 errors, 11 warnings) · `jest` (6/6 suites, 30/30 tests passing).  
_Signing keystores (`@jayanthm__jmoney.jks`, `keystore.properties`) are properly untracked in git._

### Fixes Needed (Bugs, Data-Loss Risks, Regressions)

- [x] **Inverted `isPartial` flag in `useTransactionSync`** — `src/hooks/useTransactionSync.ts:24` passes `manual` into `syncTransactions(userId, isPartial = true)`. Auto-sync (`manual = false`) triggers a full wipe-and-resync on tab focus, while manual sync only does a partial sync. Also `performSync` depends on `isAutoSyncing` (lines 47–68), causing re-triggering inside `useFocusEffect`.
- [x] **Destructive `DELETE` before pull across sync modules** — `transactionSync.ts:96-97`, `goalSync.ts:69`, `budgetSync.ts:87`, `categorySync.ts:58`, `payeeSync.ts:55`, `groupSync.ts:55`, `quickTransactionSync.ts:99` wipe local tables before verifying push/fetch succeeded.
- [x] **`is_living_cost` wiped on every category sync** _(User note: store/sync in Supabase)_ — `src/db/metaQueries.ts:146-151` doesn't mark `sync_status = 1`; `categorySync.ts:31,58-67` strips it on push and omits it on re-insert.
- [x] **SQL string interpolation & `null` → `'null'` coercion** — unescaped template interpolation in `syncService.ts:43`, `transactionSync.ts`, `goalSync.ts`, `budgetSync.ts`, `categorySync.ts`, `payeeSync.ts`, `groupSync.ts`, `queries.ts`, `transactionQueries.ts`, `budgetQueries.ts`, `groupQueries.ts`, `metaQueries.ts`. Convert to `?` placeholders (matching `goal_contributions` and `quickTransactionSync.ts`).
- [x] **Deleted transaction groups resurrect on sync** — `src/db/groupQueries.ts:34` hard-deletes locally instead of soft-deleting (`deleted = 1, sync_status = 1`), and `groupSync.ts` has no delete-push logic.
- [x] **`formatCurrency` strips minus signs** — `src/utils/formatters.ts:13` calls `Math.abs(amount)` with no sign prefix; negative filtered totals (`app/(tabs)/transactions/index.tsx:578-579`) and negative net worth (`DashboardNetWorth.tsx:26`) show in red with no `-`.
- [x] **Biometric lock unmounts entire nav tree + init failure blank screen** — `app/_layout.tsx:100` should render `<BiometricLock />` as an overlay instead of unmounting `<RootLayoutNav />`. Also `initDB()` failures (lines 74–77) strand users on a blank screen after the 3s splash timeout; `SplashScreen.preventAutoHideAsync()` is never called.
- [x] **Non-atomic `goal_contributions` writes** — `src/db/metaQueries.ts:95-144` runs two separate `db.runAsync` statements without `db.withTransactionAsync`, risking desynced `goals.current_amount`.
- [x] **FlashList v2 removed prop masked by cast** — `app/(tabs)/transactions/index.tsx:27,614` casts `ShopifyFlashList` as `React.ElementType` and passes removed `estimatedItemSize={70}`.
- [x] **`resetAppData` & `handleResetData` miss tables/keys/notifications** — `src/db/queries.ts:16-31` misses `quick_transactions`; `src/hooks/useAppSettings.ts:57-73` misses canceling OS notifications and clearing `@last_sync_quick_transactions_` / `@last_sync_transaction_groups_`.
- [x] **Missing config plugins / permission strings in `app.json`** — missing entries for `expo-local-authentication` (`NSFaceIDUsageDescription`), `expo-location`, `expo-notifications`.
- [x] **`getNetWorth` & `getMonthlyFilteredStats` misclassify non-Income types** — `transactionQueries.ts:91` subtracts anything not `'Income'`; `reportQueries.ts:249-250` overwrites `exp` instead of accumulating (`+=`).
- [x] **Biometric disable & `notificationService` edge cases** — `useBiometrics.ts:39-44` disables without re-auth, stores unencrypted in `AsyncStorage`, not cleared on `signOut`; `notificationService.ts:16-36` requests permission before turning off notifications and doesn't guard `parseInt` against `NaN`.

### Useful Updates

- [x] **Stop silently swallowing sync errors** — `goalSync.ts`, `categorySync.ts`, `payeeSync.ts`, `groupSync.ts` drop Supabase errors without logging; `syncService.ts:88-132` silently ignores concurrent syncs; `useAppSettings.ts:44` lacks user-facing error toast.
- [x] **React purity & timer race fixes** — `useDashboardSync.ts:48-54` and `ThemeContext.tsx:96` perform side effects inside state updaters; `ToastContext.tsx:48-64` doesn't track/clear inner `setTimeout`.
- [x] **Coordinate `0` bug & SQLite types** — `transactionQueries.ts:64-65` uses `|| null` instead of `?? null`; `getMinTransactionYear` types `strftime('%Y')` result as `number | null` instead of `string | null`; `budgetQueries.ts:32-37` prevents clearing fields to `''`.
- [x] **Consolidate hardcoded/inconsistent constants** — `APP_CONFIG.VERSION` is `'1.2.0'` (`src/constants/index.ts:9`); `STORAGE_KEYS.THEME` mismatches `ThemeContext.tsx:31`; hardcoded `'@last_sync_transactions_'`; hardcoded `('Subscription', 'Bills')` in `reportQueries.ts:61`; Supabase URL/key hardcoded in `src/services/supabase.ts:5-7` instead of `EXPO_PUBLIC_*`.
- [x] **Remove `console.warn` monkey-patch & use `logger`** in `app/_layout.tsx:11-21,41,70-91`.
- [x] **Use `useWindowDimensions()`** instead of import-time `Dimensions.get('window')` in `login.tsx:25`, `living-costs.tsx:20`, `ActionModal.tsx:16` (for iPad rotation / Split View).

### Optional Updates

- [x] Remove dead `pendingAction` state & check `QuickActions.initial` for cold launches in `QuickActionHandler.tsx:14,98-105` (and clear line 39's `setTimeout`).
- [x] Fix `useAsyncOperation.ts:7-9` inverted `rethrow` JSDoc and unimplemented `showErrorToast`.
- [x] Replace `Date.now() - 86400000` with `subDays` from `date-fns` in `formatters.ts:34` (DST safety).
- [x] Update stale `"Expo Go SDK 54+"` log in `notificationService.ts:64`.
- [x] Skip extra empty page request in `transactionSync.ts:175` when `data.length < CHUNK_SIZE`.
- [x] Remove no-op `onPress={() => {}}` props in `payees.tsx`, `groups.tsx`, `categories.tsx`, `subscription-bills.tsx`.
- [x] Narrow `ALTER TABLE` error catch in `database.ts:154-200` (skip duplicate-column only) and drop redundant `latitude`/`longitude` migrations.
- [x] Clean up stale root docs (`AI_CONTEXT.md`, `EXPO_UI_IMPLEMENTATION_*.md`, `IMPROVEMENTS_AND_FUNCTIONALITIES.md`, `router_issues.md`, `APK_SIZE_REDUCTION.md`, `ai_context.json`).
- [x] Clear remaining 3 `any` lint warnings (`app/_layout.tsx:10`, `NativeHeaderBackButton.tsx:9`) and 1 unused `eslint-disable` (`jest-setup.ts:1`).
- [x] Wrap other data-heavy tabs/reports in `DataErrorBoundary` (currently only `transactions/index.tsx:480`).

---

## 2. `jmoney-mac` (Native macOS — SwiftUI + GRDB)

### Fixes Needed (Bugs, Risks, Security)

- [x] **`LocationService` leaks continuations & hangs forever** — `Jmoney/Services/LocationService.swift:28-39,52-63,108-120`: `CLLocationManager` and weak `delegate` are locals and deallocate before callbacks fire; `group.cancelAll()` does not cancel `withCheckedContinuation`.
- [x] **Reorder priority pushes never execute (`runEntityPush` orphaned)** — `Jmoney/Navigation/RootView.swift:89-99,177-195`: `RootView.body` lacks `.onChange(of: appState.entityPushRequest)`.
- [x] **Real Supabase credentials in git-tracked `Jmoney.xcconfig`** — `Jmoney.xcconfig:25-26` is tracked in git (`M Jmoney.xcconfig`). Split into a tracked empty template + gitignored local xcconfig.
- [x] **Full sync wipes local transactions before fetching** — `Jmoney/Services/Sync/TransactionSync.swift:229-260`: `DELETE FROM transactions WHERE user_id = ?` runs before fetching page 1; a network error wipes the local ledger.
- [x] **`goal_contributions` sync ordering & missing push coverage** — `Jmoney/Services/Sync/GoalSync.swift:89-106,211-219` & `SyncService.swift:283-284`: `GoalSync.pull` clobbers local `goals.current_amount` before syncing contributions; `GoalSync.push` doesn't push contributions; `pullContributions` uses `onConflict: .replace` without guarding unsynced local rows.
- [x] **`AmountCalculator.apply(".")` blocks decimals after operator** — `Jmoney/Support/AmountCalculator.swift:120`: `"5.2+"` splits without `omittingEmptySubsequences: false`, so `.` is silently blocked (can't type `"5.2+0.3"`).
- [x] **`CSV.escape` fails to quote CRLF (`\r\n`)** — `Jmoney/Support/CSV.swift:92-97`: `"\r\n"` is a single grapheme cluster in Swift, so `contains("\r")` and `contains("\n")` both return `false`.
- [x] **`ExportService.backupJSON` omits `goal_contributions`** — `Jmoney/Services/ExportService.swift:129-168`: exports only 7 original tables, missing `goal_contributions`.
- [x] **`RootView.finish(.alreadyRunning)` clears `isSyncing` early** — `Jmoney/Navigation/RootView.swift:200-217`: sets `appState.isSyncing = false` while the first sync is still running.
- [x] **Non-thread-safe shared `ISO8601DateFormatter`** — `Jmoney/Services/Sync/GoalSync.swift:247-253`: `static let fractional` accessed from async contexts without isolation.
- [x] **`SessionStore.signOut()` swallows failure** — `Jmoney/Stores/SessionStore.swift:116-121`: `try? await auth.signOut()` leaves Keychain token intact if removal fails, restoring session on next launch.
- [x] **`SupabaseSyncBackend.fetchAll` has no pagination** — `Jmoney/Services/Sync/SupabaseSyncBackend.swift:25-32`: PostgREST's 1,000-row cap silently truncates large tables and `replaceAll` wipes remaining local rows.
- [x] **`SessionStore.withRestoreTimeout` can hang past 7s** — `Jmoney/Stores/SessionStore.swift:79-92`: `withTaskGroup` still waits if `auth.restoreSession()` doesn't cooperate with cancellation.

### Useful Updates

- [x] **Add `@MainActor` isolation** to `AppState.swift:9`, `SessionStore.swift:15`, `DatabaseService.swift:11`, `SyncService.swift:14` (also prepares for Swift 6).
- [x] **Replace `print(...)` error swallowing** in `GoalSync.swift:242` with `os.Logger` or surfaced status.
- [x] **Avoid biometric re-lock on internal panels** — `RootView.swift:78-86`: closing `NSSavePanel`/`NSOpenPanel` or About panel fires `didBecomeActiveNotification` and immediately re-locks.
- [x] **Validate lat/lon finiteness & bounds** in `ImportService.swift:255,307-315` (`nan`, `inf`, `-90...90`, `-180...180`).
- [x] **Enforce `https` scheme** in `SupabaseConfig.swift:59-64` (with optional localhost exception).
- [x] **Fix `AmountCalculatorPopover` layout & accessibility** — `AmountCalculatorPopover.swift:105`: `.gridCellColumns` inside an `HStack` is a no-op; add `.accessibilityLabel` for `"C"`, `"⌫"`, `"÷"`, `"×"`.
- [x] **Remove redundant double-push during `runFullSync`** (`SyncService.swift:92-102` + each entity's `pull`).

### Optional Updates

- [x] Remove or wire up unused `GlassContainer.swift` (and use `#available(macOS 26, *)` `.glassEffect(...)` if kept).
- [x] Replace avoidable force unwraps (`AmountCalculatorPopover.swift:89`, `GoalContributionsView.swift:244`, `BudgetsView.swift:321`) with `if let` / `guard let`.
- [x] Update stale "six tables" doc comment in `SettingsService.swift:26`.
- [x] Remove unused `semaphore` in `Scripts/la_probe.swift:38`.
- [x] Handle unary minus after binary operators (e.g., `5 × -2`) in `AmountCalculator.swift:53-60`.

---

## 3. `JmoneyWear` (Wear OS — Kotlin + Compose + Room)

### Fixes Needed (Bugs, Security, Sync & Runtime Risks)

- [ ] ~~**Guard `BuildConfig.DEV_EMAIL` / `DEV_PASSWORD` to debug builds only**~~ _(Skipped — intentional for personal watch app to avoid typing credentials on watch)_ — `app/build.gradle.kts:46-50` defines them in `defaultConfig`; `LoginViewModel.kt:53-56` and `TileDataFetcher.kt:40-44` fall back to dev auto-login without checking `BuildConfig.DEBUG`.
- [x] **`SyncWorker` never restores auth on cold start & retries forever** — `SyncWorker.kt:13-33`: calls `runPartialSync()` without `autoLogin()`, has no `runAttemptCount` cap, and retries permanent failures endlessly.
- [x] **Auth session init race & un-resilient `SecureStorage`** — `AuthRepositoryImpl.kt:30-50,61-67,75`: unsupervised `Dispatchers.Main` collector can wipe saved session before `autoLogin()`; default `Json` lacks `ignoreUnknownKeys = true`; `signOut()` doesn't clear local session if offline; `android:allowBackup="true"` with no backup exclusion can crash `EncryptedSharedPreferences` after restore.
- [x] **Sync ordering & partial sync data-loss risks** — `SyncRepositoryImpl.kt:157-164` pushes transactions _before_ categories/payees/groups (FK violation risk); `TransactionSync.kt:159-161` bypasses pending-change merge in partial sync; `gt("tid", lastTid)` misses updates/hard-deletes without `tid` bumps; `toSupabaseTransactionTimestamp()` drops timezone offsets.
- [x] **Budgets ignore `interval` and `startDate`** — `BudgetsViewModel.kt:56-79` and `TileDataFetcher.kt:120-136` always query the current calendar month.
- [x] **Tile config activities fail on cold start** — `BudgetTileConfigActivity.kt:61-70` and `GoalTileConfigActivity.kt:61-70` don't call `autoLogin()`.
- [x] **Sign-out leaves background sync & stale tile data** — `SettingsViewModel.kt:66-70` doesn't cancel `SyncScheduler` or refresh/clear tiles.
- [x] **Force-unwrap `requestParams.deviceConfiguration!!`** across all 16 `*TileService.kt` files.
- [x] **Silent release fallback to debug signing & Kotlin metadata pin mismatch** — `app/build.gradle.kts:57-62,151-156` (pins `kotlinx-metadata-jvm` `2.1.0` with Kotlin `2.4.21`).
- [x] **`DashboardViewModel.addTransaction()` never refreshes tiles & ignores sync failure** (`DashboardViewModel.kt:197-198`).
- [x] **`SyncViewModel` tile refresh bugs** — `startSyncIfNeeded()` never refreshes tiles; `forceFullSync()` refreshes tiles even on failure (`SyncViewModel.kt:29-40`).

### Useful Updates

- [x] **React to `sessionFlow` & date rollover in ViewModels** — `DashboardViewModel`, `BudgetsViewModel`, `GoalsViewModel`, `TransactionsViewModel` freeze `userId` and `LocalDate.now()` at init.
- [x] **SQL-level pagination in `TransactionsViewModel`** — currently loads all rows into memory and calls `.take(limit)`.
- [x] **Use `collectAsStateWithLifecycle()` & fix first-install UI flash** in `MainActivity.kt:90-99` (`hasSynced` defaults to `true`).
- [x] **Deduplicate `BudgetTileService*` (4) & `GoalTileService*` (3)** into base classes; reuse `RemoteSnapshotLoader` pagination across sync modules; update only the configured tile slot in `BudgetTileConfigActivity.kt:136-142`.
- [x] **Add battery/backoff constraints** in `SyncScheduler.kt:18-24` (`setRequiresBatteryNotLow(true)`, `setBackoffCriteria`).
- [x] **Move `compose.ui.tooling` & `wear.tiles.tooling` to `debugImplementation`** (`app/build.gradle.kts:93,103`).
- [x] **Migrate off deprecated `security-crypto`** (`SecureStorage.kt`) to DataStore + Android Keystore.
- [x] **Fix hardcoded `₹`, locale-less `String.format`, `-₹0` in `Formatters.kt`, silent JSON catches**, and add `AND user_id = :userId` to `BudgetDao`/`GoalDao` `softDelete`.
- [x] **Avoid double auth check in tiles** and set `freshnessIntervalMillis` on data tiles.

### Optional Updates

- [x] Remove dead `RemoteMutation.kt` (unused in `src/main`), unused `supabaseClient` param/imports in `SyncRepositoryImpl.kt:40`, unused `DashboardViewModel` import in `MainActivity.kt:39`, and replace `e.printStackTrace()` with `Log`.
- [x] Simplify single-flow `combine(...)` to `.map { ... }` in `SettingsViewModel.kt:33-35`; add debug tag strings to `GoalTileService.kt:82` & `GoalTileService2.kt:82`.
- [x] Move hardcoded Supabase URL/anon key from `NetworkModule.kt:17-18` to `BuildConfig` / `local.properties`.
- [x] Review `android:exported="true"` on `BudgetTileConfigActivity` / `GoalTileConfigActivity` (`AndroidManifest.xml:47-61`).
- [x] Extract hardcoded UI strings into `strings.xml`.
