# Extra Features & Cross-Platform Improvements — `4.0.0 (13)`

> Status: **Reviewing one by one** (no code changes yet)  
> Tailored specifically to your selected `4.0.0` features and personal device setup (S24 Ultra, MacBook Air M1, Galaxy Watch Ultra 1, backup iPhone 12 mini / iPad 9th gen).

---

## Items for Yes / No Review

- [ ] ~~**1. Shared Rule-Based Quick Parser (RN + Mac + Watch)**~~ _(Skipped)_ — lightweight fallback parser for `"coffee 180"` used by Watch voice entry, backup iPhone 12 mini / iPad 9th gen, and as a fast pre-pass alongside `expo-ai` / `FoundationModels`.
- [x] **2. Auto-Pull on Foreground / Wake Across Devices** — silently sync on app foreground (RN/Mac) so transactions logged on Watch appear on phone/Mac without pressing Sync manually.
- [x] **3. Open Watch/Mobile GPS Locations in Maps (RN + Mac)** — tap a transaction's location pin to open Google/Apple Maps (completes the new Watch GPS capture end-to-end).
- [x] **4. Typo-Tolerant / Fuzzy Search (RN + Mac)** — offline search that forgives typos (`"swigy"` → `Swiggy`) across transactions, payees, and categories.
- [x] **5. Recent Amount Chips in Add Transaction (RN + Mac + Watch)** — show 2–3 recent amounts as 1-tap chips when a payee is selected (e.g., Coffee → `₹150`, `₹180`, `₹220`).
- [x] **6. Accidental Duplicate Entry Warning (RN + Mac + Watch)** — subtle warning if you save the exact same amount + payee within a few minutes (catches double-logs between Watch & Phone).
- [x] **7. Unified Period / Pay-Day Calculation Check (All 3 Apps)** — verify and align `pay_day`, Daily Limit, Remaining, and Spending Pace math identically across RN, Mac, and Watch.
- [x] **8. Shared Sync Contract Fixture Tests (All 3 Repos)** — one shared JSON test fixture covering all 8 tables (`goal_contributions`, `is_living_cost`, `target_date`, timestamps, sentinels) tested in Jest, XCTest, and JUnit.
- [x] **9. In-App Diagnostic / Sync Log Viewer (RN + Mac + Watch)** — lightweight viewer in Settings showing recent sync events/errors so you can debug on-device without connecting a laptop.
- [x] **10. Smart End-of-Day Reminder Notification (RN + Mac)** — upgrade the daily reminder text from generic text to `"Today: ₹X spent (N items) · ₹Y left in daily limit"` using local SQLite data.

---

## Round 2 — More Ideas & Improvements

- [x] **11. Privacy Mode / Hide Amounts Toggle (RN + Mac)** — 1-tap eye icon to blur/mask ₹ figures when opening the app in public or screen-sharing.
- [ ] ~~**12. Merge Duplicate Payees / Categories Tool (RN + Mac)**~~ _(Skipped)_ — merge two payees or categories and automatically reassign all linked transactions (sync-safe).
- [x] **13. Haptic Feedback Polish (RN + Watch)** — crisp consistent haptics on save, delete/undo, quick-transaction tap, and calculator keys.
- [x] **14. Month-End "Month in Review" Summary Card (RN + Mac)** — compact recap: income, spend, net saved, top 3 categories, biggest single expense, vs. last month.
- [ ] ~~**15. Quick Context-Menu Edit on Transaction Row (RN + Mac)**~~ _(Skipped)_ — long-press / right-click a transaction to quickly change category, payee, date, or duplicate/delete.
- [ ] ~~**16. Smart Search Operators (RN + Mac)**~~ _(Skipped)_ — support `>500`, `<200`, `today`, `income`, `expense` directly in the search box.
- [x] **17. Watch Quick Amount Stepper Pills / Crown Support (Wear OS)** — quick `+50` / `+100` / `+500` pills & rotary input on the Galaxy Watch Ultra alongside the numeric keypad.
- [x] **18. Rolling Local Pre-Sync DB Backup (RN + Mac)** — auto-save a local `last-good.db` snapshot before any force-sync/reset for 1-tap disaster recovery.
- [x] **19. Goal Milestone Markers (25% / 50% / 75% / 100%) (RN + Mac + Watch)** — subtle milestone indicators and completed badge on savings goals.
- [x] **20. Contextual Empty States & Retry Actions (RN + Mac)** — polished empty states (e.g., `"No matches — Clear filters"`, quick CTA buttons) across lists and reports.
