# On-Device AI Plan — `4.0.0` (Galaxy S24 Ultra + MacBook Air M1)

> Status: **Approved for `4.0.0` (15 / 24 selected)**  
> Goal: **100% on-device** — zero cloud API keys, zero server cost, zero data leaving the device.  
> **Visibility rule:** Completely hidden when unavailable (OnePlus Nord, iPhone 12 mini, iPad 9th gen, Galaxy Watch Ultra).

---

## Target Device Matrix

| Device                   | Platform / App           | On-Device Engine                                |
| :----------------------- | :----------------------- | :---------------------------------------------- |
| **Galaxy S24 Ultra**     | `jayledger` (Android)    | Gemini Nano (`expo-ai` / ML Kit Prompt API)     |
| **MacBook Air M1**       | `jmoney-mac` (macOS 26+) | Apple Intelligence (`FoundationModels`)         |
| **OnePlus Nord**         | `jayledger` (Android)    | Hidden (`isAvailable === false`)                |
| **iPhone 12 mini**       | `jayledger` (iOS)        | Hidden (`isAvailable === false`)                |
| **iPad 9th gen**         | `jayledger` (iOS)        | Hidden (`isAvailable === false`)                |
| **Galaxy Watch Ultra 1** | `JmoneyWear` (Wear OS)   | Excluded (lightweight local voice matcher only) |

---

## Approved Features (15 / 24)

### Round 1 (8 / 12)

- [x] **1. Natural-Language Quick Entry** — `"coffee 180 starbucks yesterday"` → pre-fills amount, type, payee, category, note, date (always requires confirmation).
- [ ] ~~**2. Paste Bank / UPI SMS → Auto-Fill Transaction**~~ _(No)_
- [x] **3. Unseen Merchant / Note → Category Suggestion** — runs only when Frequency × Recency has no history match.
- [ ] ~~**4. Clean Up Messy Transaction Notes**~~ _(No)_
- [ ] ~~**5. Receipt / Bill Text → Fill Transaction (Local OCR + AI)**~~ _(No)_
- [x] **6. Home Spending Insight Card** — 1–2 sentence insight from pre-computed SQLite totals, cached per day/sync.
- [x] **7. Report Recap** — 2–3 concise takeaways inside Monthly / Yearly / Custom Range Summary reports.
- [x] **8. Natural-Language Search → Ledger Filters** — `"food over 500 last month"` → structured SQLite filters (date range, category, payee, min/max amount).
- [x] **9. Natural-Language Q&A Over Pre-Computed Summaries** — prompt box in Reports querying compact SQLite summary JSON only.
- [ ] ~~**10. Budget Limit Suggestion**~~ _(No)_
- [x] **11. Goal Feasibility Check** — 1-line check comparing `Save ₹X/mo` vs. average monthly net savings.
- [x] **12. Duplicate Payee / Category Detector (Suggestions Only)** — lists near-duplicates in Settings → Sync Health (never auto-merges).

### Round 2 (6 / 10)

- [x] **13. End-of-Month Forecast ("Where You'll Land")** — 1-line pace forecast on Home from SQLite totals.
- [x] **14. Anomaly / Unusual Spend Flag** — subtle note if an expense is unusually high vs. 90-day category average.
- [ ] ~~**15. Recurring / Subscription Pattern Detector**~~ _(No)_
- [x] **16. Top Savings Opportunities (Cutback Ideas)** — 1–2 practical tweaks from top growing categories over 3M.
- [ ] ~~**17. Living Cost vs. Discretionary Split Summary**~~ _(No)_
- [ ] ~~**18. Payday / Runway Summary**~~ _(No)_
- [x] **19. Voice → Natural-Language Quick Entry (S24 Ultra Mic)** — Android speech recognizer → on-device AI pre-fill in Add Transaction.
- [x] **20. Smart Daily Reminder Summary (AI Tone)** — natural phrasing over pre-computed daily totals.
- [ ] ~~**21. Financial Year (Apr–Mar) Tax / Summary Digest**~~ _(No)_
- [x] **22. Settings → On-Device AI Status & Master Toggle** — shows engine status + single On/Off toggle (hidden on non-AI devices).
- [x] **23. "Creeping Spend" 3-Month Streak Alert** — flags any category that increased 3 months in a row inside the Home Insight card.
- [ ] ~~**24. Quick Ask Box in Mac Menu Bar (`₹` Icon)**~~ _(No)_

---

## Guardrails

- No cloud LLM calls or API keys.
- Never auto-save transactions or auto-merge payees/categories.
- Never ask the model to do arithmetic — SQLite/GRDB always computes totals first.
- All AI UI is completely hidden when `isAvailable` is `false` or the master toggle is OFF.
