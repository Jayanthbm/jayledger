# Feature Ideas — Jmoney Ecosystem

> Status: **Brainstorm / Review list** (no code changes made yet)  
> Tailored for your personal device setup: **Galaxy S24 Ultra** (primary), **MacBook Air M1** (primary), **Galaxy Watch Ultra 1** (companion), **iPhone 12 mini & iPad 9th gen** (backups).

Related docs:

- [PLATFORM_PARITY_AND_VERSIONING_PLAN.md](./PLATFORM_PARITY_AND_VERSIONING_PLAN.md) — planned `3.1.0 (13)` items
- [DEEP_AUDIT_REPORT.md](./DEEP_AUDIT_REPORT.md) — bugs, useful updates, optional cleanups

---

## 1. High-Value Everyday Features (RN + Mac)

- [ ] ~~**Split Transactions**~~ _(Skipped)_ — split a single bill/receipt across multiple categories (e.g., supermarket order → Groceries + Household) while keeping one total debit.
- [ ] ~~**Recurring Transactions / Auto-Entries**~~ _(Skipped)_ — mark rent, salary, EMIs, and subscriptions as recurring (monthly/weekly/yearly) with one-tap "Log due items" or auto-creation on app open, plus upcoming bills preview.
- [ ] ~~**Transfers Between Accounts / Wallets (Optional Light Mode)**~~ _(Skipped)_ — track cash vs. bank vs. credit card balances or simple tagged accounts without skewing income/expense totals (pairs naturally with fixing `type != 'Income'` in `getNetWorth`).
- [x] **Duplicate / Clone Transaction** — one-tap duplicate from any transaction row (opens Add Transaction pre-filled with today's date).
- [x] **Undo Toast After Delete** — 5-second "Undo" snackbar when deleting a transaction, budget, or goal contribution instead of only relying on a confirmation dialog.
- [x] **Smart Defaults in Add Transaction** — auto-suggest last-used category/group when selecting a payee (works offline with pure SQLite, zero AI needed).
- [ ] ~~**Saved Filter Presets**~~ _(Skipped)_ — save common transaction filter combos (e.g., "This Month Dining", "Tax Deductible", "Work Reimbursements") as 1-tap chips.
- [ ] ~~**Notes / Tags on Transactions**~~ _(Skipped)_ — lightweight tags (e.g., `#reimbursable`, `#trip-goa`, `#tax`) for cross-category tracking beyond single `group_id`.

---

## 2. Dashboard, Budgets & Goals Enhancements (RN + Mac)

- [ ] ~~**Budget Rollover Toggle**~~ _(Skipped)_ — option per budget to carry unused remainder (or overspend) into the next period.
- [x] **Budget Threshold Alerts** — local notification when a budget crosses 80% or 100% spent (no server needed).
- [x] **Goal Target Date & Required Monthly Saving** — add optional `target_date` to goals to show "Save ₹X/month to hit goal on time."
- [x] **Goal Contributions View on Wear OS** — show recent contributions (read-only) once Phase B sync lands on `JmoneyWear`.
- [x] **Spending Pace / Burn-Rate Indicator** — on Dashboard, compare "Month progress %" vs. "Budget spent %" (e.g., "Day 10 of 30 — 48% spent, slightly ahead").
- [ ] ~~**Visual Charts in Reports**~~ _(Skipped)_ — add clean bar/line/donut charts in `jayledger` (RN) and `jmoney-mac` (Swift Charts) for monthly trends and category breakdown alongside existing tables.
- [x] **Net Worth Over Time Chart** — historical month-end net worth trend line computed directly from local transactions.
- [x] **Multi-Month / Custom Date Range Reports** — extend Reports beyond single month/year comparisons (e.g., last 3 months, last 6 months, financial year Apr–Mar for India).

---

## 3. Platform-Specific Power Features

### Galaxy S24 Ultra (`jayledger` Android)

- [ ] ~~**Home Screen Widgets**~~ _(Skipped)_ — glanceable Remaining / Daily Limit / Today's Spend + quick `+` button (via Android AppWidget / Glance or Expo widget library).
- [ ] ~~**Notification Listener Auto-Draft (SMS / UPI / Bank Alerts)**~~ _(Skipped)_ — _very popular in India_ — detect debit/credit notifications from banks/GPay/PhonePe/Paytm and create an unconfirmed draft notification so you tap once to save. (Stays 100% on-device.)
- [ ] ~~**Quick Entry from Clipboard**~~ _(Skipped)_ — if you copy an amount or bank SMS, offer a subtle "Paste amount" pill in Add Transaction.
- [x] **On-Device AI (`expo-ai` / Gemini Nano)** _(already noted in plan)_:
  - [x] Natural-language quick entry (`"coffee 180 starbucks"`)
  - [x] Smart category/payee auto-suggestion
  - [x] Plain-English spending insights from pre-computed SQLite totals

### MacBook Air M1 (`jmoney-mac`)

- [x] **Menu Bar Mini App (`MenuBarExtra`)** — click the ₹ icon in the macOS menu bar to see Remaining / Today's Spend / Daily Limit and add a quick expense without opening the main window.
- [x] **Global Keyboard Shortcut for Quick Add** — e.g., `⌥⌘N` from anywhere on macOS to pop open a tiny floating quick-entry panel.
- [x] **Spotlight Integration (`CoreSpotlight`)** — search transactions, payees, or budgets from Spotlight (`⌘Space`).
- [x] **On-Device AI (`FoundationModels`)** — same offline quick entry / insights as S24 Ultra (silently hidden on older macOS if unavailable).
- [ ] ~~**Print / PDF Report Export**~~ _(Skipped)_ — export any report view cleanly as PDF for tax/records.

### Galaxy Watch Ultra 1 (`JmoneyWear`)

- [x] **Capture Location Info on Watch While Adding Transaction** — attach GPS `latitude`/`longitude` (optional toggle, same fields already in `TransactionEntity`) when logging an expense/income from the watch.
- [ ] ~~**Watch Face Complications**~~ _(Skipped)_ — show Daily Limit remaining or Today's Spend directly on the Galaxy Watch Ultra watch face (not just Tiles).
- [x] **Voice / Dictation Quick Entry** — tap mic on watch, say `"Coffee 180"` → parse amount + keyword locally and confirm save.
- [x] **Quick Undo Last Watch Entry** — undo/delete the transaction you just logged from the watch.
- [ ] **Budget Interval Support** _(also in audit fixes)_ — make budget tiles/screens accurately reflect weekly/yearly/custom budgets, not just calendar month.
- [x] **Tile Tap → Pre-filled Category/Quick Transaction** — launch directly into the exact preset instead of just the form.

---

## 4. Ecosystem & Quality-of-Life

- [ ] ~~**Unified Currency & Financial Year Setting**~~ _(Skipped)_ — configurable currency symbol/locale (default `₹` / `en-IN`) and financial year start (Jan vs. Apr).
- [x] **Sync Health / Last Sync Status Detail Sheet** — show per-table pending count (`sync_status = 1`), last synced time, and any last sync error instead of silent failures.
- [x] **Conflict / Pending Changes Viewer** — see any offline rows waiting to upload before forcing a full reset or re-sync.
