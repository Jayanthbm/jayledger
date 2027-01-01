# On-Device AI Backlog (Post-`4.0.0`)

> Status: **Planned / Backlog** (feature-gated scaffolding wrappers already exist; no UI wired yet)  
> Goal: Keep all financial data **100% on-device** — zero cloud API keys, zero server cost, zero data leaving the device.

---

## Target Device Matrix

| Device                   | Platform / App                 | On-Device Engine                              | Status                                                         |
| :----------------------- | :----------------------------- | :-------------------------------------------- | :------------------------------------------------------------- |
| **Galaxy S24 Ultra**     | `jayledger` (Android)          | Gemini Nano (`expo-ai` / ML Kit Prompt API)   | Planned (wrapper in `src/services/aiService.ts`)               |
| **MacBook Air M1**       | `jmoney-mac` (macOS 15+ / 26+) | Apple Intelligence (`FoundationModels`)       | Planned (wrapper in `Jmoney/Services/OnDeviceAIService.swift`) |
| **iPhone 12 mini**       | `jayledger` (iOS)              | None (not supported)                          | Silently hidden via runtime availability check                 |
| **iPad 9th gen**         | `jayledger` (iOS)              | None (not supported)                          | Silently hidden via runtime availability check                 |
| **Galaxy Watch Ultra 1** | `JmoneyWear` (Wear OS)         | None (uses lightweight local keyword matcher) | Intentionally excluded                                         |

---

## Planned Features (Priority Order)

### 1. Natural-Language Quick Entry _(Top Pick)_

- **Input example:** `"coffee 180 starbucks"`, `"uber 420 airport yesterday"`, `"salary 85000"`
- **Output:** Structured JSON pre-filling `amount`, `type` (`Expense` / `Income`), `payee`, `category`, `description`, and `date` in Add Transaction.
- **Fallback:** Deterministic local parser (amount regex + payee/category keyword match) when on-device AI is unavailable.

### 2. Smart Category & Payee Auto-Suggestion (Upgrade)

- Currently implemented deterministically on both RN and Mac using **Frequency × Recency** history.
- Optional AI upgrade: use on-device model only for **unseen merchants / descriptions** where local history has zero matches (matching strictly against the user's existing local category list).

### 3. Plain-English Spending Insights

- Pass **pre-computed SQLite totals** (never ask the small model to do arithmetic!) to generate 1–2 concise sentences on Dashboard/Reports:
  - e.g., _"You spent 18% less on Dining than last month. Commute is on pace to cross ₹2,000 by day 26."_
- Cache insight per day/sync so the model only runs once per meaningful change.

---

## Implementation Requirements

### Galaxy S24 Ultra (`jayledger` Android)

1. Install `expo-ai` (or verify ML Kit Prompt API Expo module compatibility with Expo SDK 59+).
2. Bump Android `minSdkVersion` from `24` → `26+` (check `android/gradle.properties` / `app.json` plugin config).
3. Wire runtime availability check (`isOnDeviceAIAvailable()`) so non-supported devices (OnePlus Nord, iPhone 12 mini, iPad 9th gen) silently hide the AI button without warnings or errors.
4. Keep APK sideload size impact minimal — confirm Gemini Nano runs via AICore system service (model weights stay outside the APK).

### MacBook Air M1 (`jmoney-mac`)

1. Guard all `FoundationModels` calls behind `#if canImport(FoundationModels)` and runtime availability (`SystemLanguageModel.default.isAvailable`).
2. Wire natural-language quick entry into the Menu Bar Quick Add panel (`⌥⌘N`) and `TransactionEditorView`.
3. Add a Dashboard insight banner (hidden automatically when Apple Intelligence is disabled or unavailable).

---

## Out of Scope / Guardrails

- No cloud LLM calls or API keys.
- Never allow the model to auto-save a transaction — always pre-fill and require explicit user confirmation.
- Never ask the model to sum or calculate currency totals (always compute in SQLite/GRDB first).
