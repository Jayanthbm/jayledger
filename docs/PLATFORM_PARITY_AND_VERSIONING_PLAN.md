# Platform Parity & Unified Versioning Plan

> Status: **Planned** (no code changes made yet)  
> Target release: **`4.0.0` (build `13`)** across all three apps

This document records the planned roadmap to align versions, build numbers, schema/sync compatibility, and missing features across the Jmoney ecosystem:

- **`jayledger`** — React Native / Expo mobile app (iOS & Android)
- **`jmoney-mac`** — Native macOS app (SwiftUI + GRDB)
- **`JmoneyWear`** — Wear OS companion app (Kotlin + Compose + Room)

---

## 1. Unified Versioning & Build Number Strategy

Yes — all three projects can share a **common semantic version** and a **common monotonically increasing build number**.

### Current State

| Project                       | Version | Build Number | Source of Truth Files                                                                                                                                                                                             |
| ----------------------------- | ------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **jayledger** (iOS & Android) | `3.0.0` | `12`         | `package.json`, `app.json` (`version`, `ios.buildNumber`, `android.versionCode`), `android/app/build.gradle` (`versionCode`, `versionName`), `ios/*/Info.plist` (`CFBundleShortVersionString`, `CFBundleVersion`) |
| **jmoney-mac** (macOS)        | `3.0.0` | `1`          | `project.yml` (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION` — regenerate with `xcodegen generate`)                                                                                                              |
| **JmoneyWear** (Wear OS)      | `2.1.0` | `7`          | `gradle.properties` (`app.versionName`, `app.versionCode`)                                                                                                                                                        |

### Proposed Next Release Baseline

Because the highest existing build number is **`12`** (`jayledger`), jumping all apps to **`4.0.0` (build `13`)** guarantees every app store and local installer accepts in-place upgrades (`13 > 12`, `13 > 7`, `13 > 1`).

| Project        | Target Version | Target Build Number | Files to Update                                                                                                                                                                                                                                       |
| -------------- | -------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **jayledger**  | `4.0.0`        | `13`                | `package.json` (`version`), `app.json` (`version`, `ios.buildNumber`, `android.versionCode`), `android/app/build.gradle` (`versionName`, `versionCode`), `ios/*/Info.plist` (or via `expo prebuild`), `src/constants/index.ts` (`APP_CONFIG.VERSION`) |
| **jmoney-mac** | `4.0.0`        | `13`                | `project.yml` (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`), then run `xcodegen generate`                                                                                                                                                          |
| **JmoneyWear** | `4.0.0`        | `13`                | `gradle.properties` (`app.versionName=4.0.0`, `app.versionCode=13`)                                                                                                                                                                                   |

> **Important notes:**
>
> - **Expo OTA updates:** `jayledger/app.json` uses `"runtimeVersion": { "policy": "appVersion" }`. Bumping `version` to `3.1.0` creates a new runtime version boundary for EAS Updates.
> - **Play Store / App Store rules:** Build numbers (`versionCode` / `CFBundleVersion` / `CURRENT_PROJECT_VERSION`) only need to strictly increase per app ID. Sharing `13` across all three makes releases easy to reason about (`3.1.0 (13)` everywhere).
> - **Patch/hotfix flexibility:** If a single platform ever needs a hotfix build between shared releases (e.g., `14`), just bump the next shared release past the highest number used (e.g., `15`).
> - **Separate package IDs:** `jayledger` uses `com.jayanth.jmoney` (iOS/Android), `JmoneyWear` uses `com.jayanth.jmoney.wear`, so their version codes do not collide on Google Play even when identical.

---

## 2. Feature Parity Gaps to Close

### Phase A — `jayledger` (Mobile): Export, Backup & CSV Import _(Dropped)_

> **Decision:** Dropped. `jmoney-mac` already provides CSV export, 7-table JSON backup export, and CSV transaction import, and Supabase handles cloud sync/backup across all devices. Keep desktop (`jmoney-mac`) as the import/export tool and remove misleading export/backup claims from `jayledger/README.md`.

### Phase B — `JmoneyWear` (Wear OS): `goal_contributions` Schema & Sync Alignment

`jayledger` and `jmoney-mac` are both at `v3.0.0` with `goal_contributions` history and Supabase sync. `JmoneyWear` (`v2.1.0`) currently only has the 7 original Room tables in `Entities.kt`.

Planned work:

1. **Room Schema Migration**
   - Add `GoalContributionEntity` and its DAO matching the Supabase/`jayledger`/`jmoney-mac` schema.
   - Increment `AppDatabase` version and write a tested, non-destructive Room migration (no fallback to destructive migration).
2. **Supabase DTO & Sync Module**
   - Add the `goal_contributions` DTO and wire push/pull sync into `GoalSync` / `SyncRepositoryImpl` with the existing failure-safety rules (a failed upload must stop refresh).
   - Clear `goal_contributions` last-sync timestamp on full reset/sign-out flows as appropriate.
3. **Optional Watch UI Enhancement**
   - Show recent goal contributions on the Goals detail view or keep it read-only initially while ensuring full sync compatibility with mobile and Mac.
4. **Verification**
   - Add unit tests for the migration and sync mapper, then run `./gradlew --no-daemon testDebugUnitTest lintDebug assembleDebug`.

### Phase C — `jmoney-mac` (macOS): Release Bump Only

No functional gaps exist relative to `jayledger` (all 11 reports, `goal_contributions` sync, calculator, calendar, budgets, goals, management CRUD, Touch ID, reminders, and import/export are already implemented).

Planned work:

- Bump `MARKETING_VERSION` to `3.1.0` and `CURRENT_PROJECT_VERSION` to `13` in `project.yml`.
- Run `xcodegen generate` and verify all XCTest unit tests pass (`634+`).

---

### Phase D — Tabular Nums (Fixed-Width Digits Across Platforms)

Gives every digit equal horizontal width so currency amounts, counters, percentages, and lists align vertically and don't jitter when values update.

| Platform                             | Current State                      | Syntax / API                                             |
| ------------------------------------ | ---------------------------------- | -------------------------------------------------------- |
| **`jayledger`** (React Native)       | Not used (`0` occurrences)         | `fontVariant: ['tabular-nums']`                          |
| **`JmoneyWear`** (Compose / Wear OS) | Not used (`0` occurrences)         | `fontFeatureSettings = "tnum"` (on `TextStyle` / `Text`) |
| **`jmoney-mac`** (SwiftUI)           | Already adopted (`47` occurrences) | `.monospacedDigit()`                                     |

Planned work:

1. **`jayledger` (Mobile)**
   - Add a reusable text style helper (e.g., `tabularNums: { fontVariant: ['tabular-nums'] }`) in `src/styles/` so it's easy to apply consistently.
   - Apply `fontVariant: ['tabular-nums']` to numeric displays across:
     - Dashboard cards (Net Worth, Remaining, Daily Limit, Pay Day countdown, Summary totals, Top Categories)
     - Transaction rows, day-group net totals, and filter summary chip
     - Amount input & calculator display
     - Budgets & Goals amounts/percentages/contribution history
     - Reports rows, totals, comparisons, and Calendar daily spend cells
   - Verify on both iOS and Android (note: ensure the active font family supports `tnum` on Android).
2. **`JmoneyWear` (Wear OS)**
   - Add `fontFeatureSettings = "tnum"` to shared numeric styles/cards (`MetricCard`, `IconMetricCard`, `PayDayCard`, `TransactionCard`, `NumericKeypad`, dashboard/budget/goal screens) and Wear OS Tiles if supported by the tile font renderer.
3. **`jmoney-mac` (macOS)**
   - Quick audit only: confirm any newly added `goal_contributions` and calculator displays also use `.monospacedDigit()`.

---

### Phase E — Dead Code Cleanup: Remove `yearlyGroup` Report Service Code

`yearlyGroup` has no UI screen on either `jayledger` or `jmoney-mac`. Removing it keeps both codebases lean and aligned with the 11 exposed reports.

Planned removals:

1. **`jayledger`**
   - `src/db/reportQueries.ts`: remove `getReportYearlySummaryByGroup`
   - `src/services/reportService.ts`: remove import, `'yearlyGroup'` from `comparisonTypes` / `reportType` check / `switch` case / drill-down branch
   - `src/hooks/useReportData.ts`: remove `'yearlyGroup'` from `isYearly`
2. **`jmoney-mac`**
   - `Jmoney/Services/ReportService.swift`: remove `yearlySummaryByGroup(...)`
   - `JmoneyTests/ReportServiceTests.swift`: remove test(s) for `yearlySummaryByGroup`
   - `Jmoney/Features/Reports/ReportDestination.swift`: remove the stale doc comment referencing `yearlyGroup`

---

### Phase F — Fix Missing Quick Actions Icons (`jayledger`)

Regression introduced in commit `4dd1b724` in `src/components/QuickActionHandler.tsx` (lines 58–78), where `setItems(...)` was wrapped in `if (Platform.OS === 'ios')`:

- **iOS bug:** `ios/Jmoney/Info.plist` already defines working static system icons (`UIApplicationShortcutIconTypeAdd`, `UIApplicationShortcutIconTypeCompose`), but runtime `setItems` overwrites them with Android-only asset names (`asset:add_transaction_icon`, `asset:quick_transaction_icon`) that do not exist in `ios/Jmoney/Images.xcassets`.
- **Android bug:** Because of `if (Platform.OS === 'ios')`, Android never calls `setItems` at all (and there is no `res/xml/shortcuts.xml`), even though the mipmap icons are generated in `android/app/src/main/res/mipmap-*/`.

Planned fix in `src/components/QuickActionHandler.tsx`:

- **iOS:** Either skip `setItems` (letting static `Info.plist` shortcuts work) or pass valid iOS icon names (`'add'` / `'compose'`).
- **Android:** Call `setItems` with `icon: 'asset:add_transaction_icon'` and `icon: 'asset:quick_transaction_icon'`.
- Verify long-press app icon popover shows both icons on both iOS and Android.

---

### Phase G — Dependency, SDK, NDK, Gradle & Tooling Upgrade Audit

Local machine tooling observed:

- **macOS:** `27.3.1` · **Xcode:** `27.3` (Build `27C47`) · **Swift:** `6.4.4`
- **Android SDK platforms installed:** `android-34`, `35`, `36`, `37.0`, `37.1`
- **Android Build-Tools installed:** `34.0.0`, `35.0.0`, `36.0.0`, `37.0.0`
- **Android NDKs installed:** `27.1.12297006`, `28.2.13676358`

#### 1. `jayledger` (React Native / Expo)

**Android native toolchain (via `react-native/gradle/libs.versions.toml` & `gradle-wrapper.properties`):**

| Tool / SDK                 | Current         | Notes / Upgrade Target                                                               |
| -------------------------- | --------------- | ------------------------------------------------------------------------------------ |
| Gradle Wrapper             | `9.4.1`         | Behind `JmoneyWear` (`9.7.0`); bump only if compatible with RN/AGP 9.x               |
| AGP                        | `9.2.1`         | Behind `JmoneyWear` (`9.3.1`); managed by RN Gradle plugin                           |
| `compileSdk` / `targetSdk` | `37`            | Up to date (`android-37.1` is installed locally; bump only when RN/Expo supports it) |
| `minSdk`                   | `24`            | Standard for RN 0.89                                                                 |
| `buildToolsVersion`        | `37.0.0`        | Matches latest installed                                                             |
| `ndkVersion`               | `28.2.13676358` | Matches latest installed locally                                                     |

**Outdated npm packages (`npm outdated`):**

> **Important Expo note:** `jayledger` is on **Expo SDK `59.x`** (`expo@59.0.7`, `expo-router@59.0.7`, etc.), while npm's `latest` dist-tag currently points to **`58.x`**. **Do NOT downgrade** `expo*` / `babel-preset-expo` / `jest-expo` / `@expo/ui` to `58.x`. Upgrade them only when the next SDK 59 patch / SDK 60 is promoted.

| Package                                     | Current   | Latest    | Priority / Action                                                                             |
| ------------------------------------------- | --------- | --------- | --------------------------------------------------------------------------------------------- |
| `@react-native-community/netinfo`           | `12.1.5`  | `12.1.6`  | Safe patch bump                                                                               |
| `ajv`                                       | `8.20.0`  | `8.21.0`  | Safe minor bump                                                                               |
| `react-native-reanimated`                   | `4.8.1`   | `4.9.0`   | Test animations after bump                                                                    |
| `react-native-worklets`                     | `0.14.1`  | `0.15.0`  | Bump together with `reanimated`                                                               |
| `@testing-library/react-native`             | `14.1.1`  | `14.2.0`  | Safe dev minor bump                                                                           |
| `@typescript-eslint/eslint-plugin`          | `8.77.0`  | `8.79.0`  | Safe dev minor bump                                                                           |
| `@typescript-eslint/parser`                 | `8.77.0`  | `8.79.0`  | Safe dev minor bump                                                                           |
| `eslint-config-prettier`                    | `10.2.0`  | `10.3.0`  | Safe dev minor bump                                                                           |
| `@react-native-async-storage/async-storage` | `2.2.1`   | `3.2.1`   | **Major** — check breaking changes before bumping                                             |
| `react-native-url-polyfill`                 | `3.0.0`   | `4.0.0`   | **Major** — verify Supabase client compatibility                                              |
| `@babel/core`                               | `7.29.21` | `8.1.9`   | **Major** — wait until Expo/Metro officially supports Babel 8                                 |
| `eslint`                                    | `9.39.5`  | `10.17.0` | **Major** — check plugin compatibility (`eslint-plugin-react`, `react-hooks`, `react-native`) |
| `typescript`                                | `6.0.3`   | `7.1.2`   | **Major** — verify `ts-jest`, `typescript-eslint`, and Expo compatibility                     |
| `lint-staged`                               | `16.4.0`  | `17.7.1`  | **Major** — low-risk dev tool bump                                                            |

#### 2. `jmoney-mac` (Native macOS — SwiftUI / XcodeGen)

| Component                  | Current                                                                                                                                                                                    | Notes / Upgrade Target                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `MACOSX_DEPLOYMENT_TARGET` | `15.0`                                                                                                                                                                                     | Host is macOS `27.3.1`; keep `15.0` if supporting older Macs, or raise intentionally if adopting newer-only APIs |
| `SWIFT_VERSION`            | `5.0`                                                                                                                                                                                      | Host toolchain is **Swift `6.4.4`** (Xcode `27.3`); plan optional migration to Swift 6 strict concurrency        |
| `GRDB.swift`               | `7.11.1` (`from: "7.0.0"`)                                                                                                                                                                 | Run Xcode **Update to Latest Package Versions** (check for newer 7.x / 8.x)                                      |
| `supabase-swift`           | `2.55.2` (`from: "2.0.0"`)                                                                                                                                                                 | Run Xcode **Update to Latest Package Versions** (check for newer 2.x)                                            |
| Transitive SwiftPM pins    | `swift-crypto 4.5.2`, `swift-asn1 1.7.3`, `swift-http-types 1.8.0`, `swift-clocks 1.1.1`, `swift-concurrency-extras 1.4.1`, `swift-issue-reporting 2.1.0`, `xctest-dynamic-overlay 1.13.1` | Auto-resolved when updating direct packages                                                                      |

#### 3. `JmoneyWear` (Wear OS — Kotlin / Compose / Room)

| Component                                   | Current                   | Notes / Upgrade Target                                                                          |
| ------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------- |
| Gradle Wrapper                              | `9.7.0`                   | Newer than `jayledger` (`9.4.1`)                                                                |
| AGP                                         | `9.3.1`                   | Newer than `jayledger` (`9.2.1`)                                                                |
| Kotlin                                      | `2.4.21`                  | Check for latest patch/minor                                                                    |
| `compileSdk` / `targetSdk`                  | `37`                      | `android-37.1` is installed locally; bump only if needed                                        |
| `minSdk`                                    | `30`                      | Standard Wear OS baseline                                                                       |
| Java compatibility                          | `17`                      | Consider staying on 17 for CI/AGP consistency or checking 21                                    |
| **Supabase Kotlin (`supabase-kt`)**         | **`3.0.2`**               | Likely outdated — check latest `3.x`                                                            |
| **Ktor (`ktor-client-okhttp`)**             | **`3.0.0`**               | Likely outdated — upgrade alongside `supabase-kt`                                               |
| **`kotlinx-serialization-json`**            | **`1.6.3`**               | Behind Kotlin `2.4.21` — bump to match latest compatible `1.x`                                  |
| **`hilt-work` / `hilt-navigation-compose`** | **`1.2.0`**               | Check newer `1.2.x` / `1.3.x`                                                                   |
| `room`                                      | `2.8.5`                   | Check latest `2.x` (especially before Phase B migration)                                        |
| `work`                                      | `2.12.0`                  | Check latest `2.x`                                                                              |
| `hilt`                                      | `2.60.1`                  | Check latest `2.x`                                                                              |
| `composeBom`                                | `2026.09.00`              | Check latest BOM                                                                                |
| `composeMaterial3` / `composeFoundation`    | `1.7.1`                   | Check latest Wear Compose                                                                       |
| `wear-tiles` / `wear-protolayout`           | `1.6.2` / `1.4.2`         | Check latest Wear Tiles & ProtoLayout                                                           |
| `play-services-wearable`                    | `20.0.1`                  | Check latest                                                                                    |
| `activity-compose` / `lifecycle`            | `1.13.0` / `2.11.0`       | Check latest                                                                                    |
| `security-crypto`                           | `1.1.0`                   | Note: Jetpack `security-crypto` is deprecated — plan migration to Keystore/DataStore if desired |
| **Legacy plugin note**                      | `com.android.legacy-kapt` | Consider migrating remaining `kapt` (Room/Hilt) to **KSP**                                      |

---

## 3. Target Devices & Future Backlog

### Personal Device Lineup (On-Device AI Compatibility)

| Device                   | Role            | App                    | On-Device AI Support                                 |
| ------------------------ | --------------- | ---------------------- | ---------------------------------------------------- |
| **Galaxy S24 Ultra**     | Primary phone   | `jayledger` (Android)  | ✅ Gemini Nano (`expo-ai` / ML Kit Prompt API)       |
| **MacBook Air M1**       | Primary desktop | `jmoney-mac` (macOS)   | ✅ Apple Intelligence / `FoundationModels` framework |
| **Galaxy Watch Ultra 1** | Watch           | `JmoneyWear` (Wear OS) | ❌ Not needed (keep lightweight)                     |
| **iPhone 12 mini**       | Backup phone    | `jayledger` (iOS)      | ❌ No Apple Intelligence (hide/fallback gracefully)  |
| **iPad 9th gen**         | Backup tablet   | `jayledger` (iOS)      | ❌ No Apple Intelligence (hide/fallback gracefully)  |

### Future / Backlog (Post-`3.1.0`): On-Device AI (`expo-ai` / `FoundationModels`)

Since all financial data stays local (no API keys, no cloud cost), these are good low-risk experiments for **S24 Ultra** and **M1 MacBook Air** (with graceful feature-detection hiding on backup iOS devices):

1. **Natural-Language Quick Entry** _(top pick)_: e.g., `"coffee 180 starbucks"` or `"uber 420 airport"` → pre-fill `amount`, `type`, `payee`, `category`, `description`, `date`.
2. **Smart Category / Payee Auto-Suggestion**: suggest best-matching existing category/payee from local list while typing.
3. **Plain-English Spending Insights**: summarize pre-computed SQLite totals on Dashboard/Reports (never ask the small model to do math).

Requirements when starting `expo-ai` on `jayledger`:

- Bump Android `minSdkVersion` from `24` → `26+` (fine for S24 Ultra).
- Runtime availability check so iPhone 12 mini / iPad 9th gen silently hide the AI action without errors.

---

## 4. Intentional Platform Differences (No Action Planned)

These differences are by design and do not require parity work:

- **Wear OS Companion Scope:** `JmoneyWear` intentionally omits Reports, Calendar, Export/Import, Search/Multi-filters, Calculator, Location tagging, Biometric lock, Reminders, and CRUD management for Categories/Payees/Groups/Budgets/Goals.
- **Wear OS Tiles:** Exclusive to `JmoneyWear`.
- **Home-Screen Quick Actions vs. Keyboard Shortcuts:** `jayledger` uses `expo-quick-actions`; `jmoney-mac` uses native menu bar commands and keyboard shortcuts (`⌘N`, `⌘⇧N`, `⌘F`, `⌘R`, `⌘E`, `⇧⌘I`).
- **Export / Import (Desktop-only):** CSV export, 7-table JSON backup export, and CSV transaction import remain exclusive to `jmoney-mac`.

---

## 4. Minor Documentation Cleanup (Optional)

- Update `jayledger/README.md` to reflect **Expo SDK 59** and **React Native 0.89.1** (currently still says SDK 58 / RN 0.83+) and remove claims about CSV/JSON export/backup (kept on `jmoney-mac` only).

---

## 5. Release Checklist (For `4.0.0 (13)`)

- [x] ~~Complete Phase A (`jayledger` CSV/JSON export & CSV import)~~ _(Dropped — desktop-only on `jmoney-mac`)_
- [ ] Complete Phase B (`JmoneyWear` `goal_contributions` migration & sync)
- [ ] Complete Phase D (Tabular nums: `fontVariant: ['tabular-nums']` in `jayledger`, `fontFeatureSettings = "tnum"` in `JmoneyWear`, quick audit in `jmoney-mac`)
- [ ] Complete Phase E (Remove dead `yearlyGroup` service code in `jayledger` and `jmoney-mac`)
- [ ] Complete Phase F (Fix missing Quick Actions icons in `jayledger/src/components/QuickActionHandler.tsx`)
- [ ] Complete Phase G (Upgrade safe patches/minors, evaluate majors carefully: npm packages, SwiftPM pins, Gradle/Kotlin/Supabase-kt/Ktor/KSP)
- [ ] Complete approved items from [DEEP_AUDIT_REPORT.md](./DEEP_AUDIT_REPORT.md) (36/37 bugs, 22/22 useful, 20/20 optional)
- [ ] Complete approved features from [FEATURE_IDEAS.md](./FEATURE_IDEAS.md) (20 selected)
- [ ] Complete approved extra improvements from [V4_EXTRA_IMPROVEMENTS.md](./V4_EXTRA_IMPROVEMENTS.md) (16/20 selected)
- [ ] Complete approved Supabase changes from [SUPABASE_AUDIT_REPORT.md](./SUPABASE_AUDIT_REPORT.md) (12/13 selected)
- [ ] Update version to `4.0.0` and build number to `13` across all three repos
- [ ] Verify builds & tests:
  - [ ] `jayledger`: `npx tsc --noEmit`, `npm run lint`, `npm test`
  - [ ] `jmoney-mac`: `xcodegen generate`, `xcodebuild ... test`
  - [ ] `JmoneyWear`: `./gradlew --no-daemon testDebugUnitTest lintDebug assembleDebug`
- [ ] Tag `v4.0.0` on all three repositories
