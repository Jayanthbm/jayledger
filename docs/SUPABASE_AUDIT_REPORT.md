# Supabase Audit Report — `jexpense` (`zmhdqtwquiznsplclwse`)

> Status: **Read-only audit** (no DB or code changes made yet)  
> Project: **`jexpense`** · Region: `ap-south-1` · Postgres `17.6.1.052` · Status: `ACTIVE_HEALTHY`  
> Note: 3 `rupee_rules_*` tables share this database — leave them untouched unless requested.

---

## 1. Schema Changes Required for `4.0.0 (13)`

- [x] **Add `is_living_cost` column to `public.categories`** — currently missing on Supabase! Add `is_living_cost boolean NOT NULL DEFAULT false` (supports your decision to store/sync it in Supabase).
- [x] **Add `target_date` column to `public.goals`** — currently missing on Supabase! Add `target_date date NULL` (supports approved **Goal Target Date & Required Monthly Saving**).
- [x] **Review unused/legacy `budgets` columns** — `spent`, `percentage_spent`, `percentage_remaining` are computed locally on clients; `updated_at` is missing on `budgets`.
- [x] **Review `quick_transactions` types** — uses `text` for `id`, `user_id`, `category_id`, `payee_id` (no FKs) and `timestamptz`, while other Jmoney tables use `uuid` and `timestamp without time zone`. _(Keep as-is if changing risks breaking existing sync; normalize carefully only if desired.)_

---

## 2. Security Fixes (from `get_advisors` + `pg_policies`)

- [x] **Lock down 6 `SECURITY DEFINER` RPC functions (`get_user_overview_*`)** — currently executable by `anon` (unauthenticated) and `authenticated` via `/rest/v1/rpc/...`:
  - `get_user_overview_current_month`, `get_user_overview_current_year`, `get_user_overview_daily_limit`, `get_user_overview_networth`, `get_user_overview_remaining`, `get_user_overview_top_categories`
  - Fix: switch to `SECURITY INVOKER` or `REVOKE EXECUTE ... FROM anon, PUBLIC` (or drop if unused by all 3 apps).
  - [Docs / Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
- [x] **Set fixed `search_path` on 4 functions** — `get_user_overview_pay_day`, `update_updated_at_column`, `get_user_transactions`, `touch_updated_at` (`SET search_path = public` or `''`).
  - [Docs / Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable)
- [x] **Fix RLS policies (role + `WITH CHECK`)** — policies on `budgets`, `categories`, `goals`, `payees`, `transaction_groups`, `transactions` use `TO public` instead of `TO authenticated` and lack `WITH CHECK` on `UPDATE`.
- [x] **Revoke `anon` table privileges (clears `pg_graphql_anon_table_exposed` warnings)** — `anon` has `SELECT` on all 11 tables in `public`; revoking from `anon` ensures unauthenticated callers cannot see schema objects in GraphQL.
  - [Docs / Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0026_pg_graphql_anon_table_exposed)
- [ ] ~~**Enable Leaked Password Protection & check Email OTP length**~~ _(Skipped)_ — Auth dashboard settings (HaveIBeenPwned check + OTP ≥ 8 digits).
  - [Docs / Remediation](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)

---

## 3. Performance & Index Cleanup (from `get_advisors`)

- [x] **Wrap `auth.uid()` in `(SELECT auth.uid())` across 35 RLS policies** — stops per-row re-evaluation (big win on your 5,366-row `transactions` table).
  - [Docs / Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan)
- [x] **Consolidate 14 duplicate permissive RLS policies** on `transactions` and `transaction_groups`.
  - [Docs / Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0006_multiple_permissive_policies)
- [x] **Add indexes on 4 unindexed foreign keys** — `budgets(user_id)`, `goals(user_id)`, `transactions(user_id)`, `transactions(group_id)`.
  - [Docs / Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys)
- [x] **Drop or keep 3 unused indexes** — `idx_transaction_groups_priority`, `idx_categories_priority`, `idx_payees_priority` (tiny tables: 5, 27, 76 rows).
  - [Docs / Remediation](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index)

---

## 4. Row Counts Snapshot (for context)

| Table                         |  Rows |
| ----------------------------- | ----: |
| `transactions`                | 5,366 |
| `payees`                      |    76 |
| `goal_contributions`          |    33 |
| `categories`                  |    27 |
| `quick_transactions`          |    26 |
| `budgets`                     |     8 |
| `transaction_groups`          |     5 |
| `goals`                       |     4 |
| `rupee_rules_monthly_records` |     7 |
| `rupee_rules_goals`           |     1 |
| `rupee_rules_sync_profile`    |     0 |
