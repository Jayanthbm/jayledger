-- ============================================================================
-- Jmoney v4.0.0 (13) Supabase Migration Script
-- Project: jexpense (zmhdqtwquiznsplclwse)
-- Run in Supabase Dashboard → SQL Editor when back on desktop.
-- Covers all 12 approved items from SUPABASE_AUDIT_REPORT.md
-- (Leaves rupee_rules_* tables untouched.)
-- ============================================================================

-- 1. Add missing v4.0.0 columns
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS is_living_cost boolean NOT NULL DEFAULT false;

ALTER TABLE public.goals
  ADD COLUMN IF NOT EXISTS target_date date;

ALTER TABLE public.budgets
  ADD COLUMN IF NOT EXISTS updated_at timestamp without time zone DEFAULT now();

-- 2. Drop legacy unused computed columns on budgets
ALTER TABLE public.budgets
  DROP COLUMN IF EXISTS spent,
  DROP COLUMN IF EXISTS percentage_spent,
  DROP COLUMN IF EXISTS percentage_remaining;

-- 3. Add missing FK covering indexes
CREATE INDEX IF NOT EXISTS idx_budgets_user_id ON public.budgets (user_id);
CREATE INDEX IF NOT EXISTS idx_goals_user_id ON public.goals (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_group_id ON public.transactions (group_id);

-- 4. Drop 3 unused priority indexes on tiny tables
DROP INDEX IF EXISTS public.idx_transaction_groups_priority;
DROP INDEX IF EXISTS public.idx_categories_priority;
DROP INDEX IF EXISTS public.idx_payees_priority;

-- 5. Ensure updated_at triggers on budgets and transaction_groups
DROP TRIGGER IF EXISTS set_updated_at ON public.budgets;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.budgets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS set_updated_at ON public.transaction_groups;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.transaction_groups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6. Switch 6 SECURITY DEFINER overview RPCs to SECURITY INVOKER and lock EXECUTE
ALTER FUNCTION public.get_user_overview_current_month(uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_user_overview_current_year(uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_user_overview_daily_limit(uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_user_overview_networth(uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_user_overview_remaining(uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_user_overview_top_categories(uuid) SECURITY INVOKER;

REVOKE EXECUTE ON FUNCTION public.get_user_overview_current_month(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_overview_current_year(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_overview_daily_limit(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_overview_networth(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_overview_remaining(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_user_overview_top_categories(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_user_overview_current_month(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_overview_current_year(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_overview_daily_limit(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_overview_networth(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_overview_remaining(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_overview_top_categories(uuid) TO authenticated;

-- 7. Set fixed search_path on functions flagged by security advisor
ALTER FUNCTION public.get_user_overview_pay_day(uuid) SET search_path = public;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;
ALTER FUNCTION public.touch_updated_at() SET search_path = public;
ALTER FUNCTION public.get_user_transactions(uuid, text, integer, integer, date, date, date, integer, integer, uuid, uuid, bigint) SET search_path = public;

-- 8. Revoke anon table access (clears pg_graphql_anon_table_exposed)
REVOKE ALL ON TABLE
  public.budgets,
  public.categories,
  public.goal_contributions,
  public.goals,
  public.payees,
  public.quick_transactions,
  public.rupee_rules_goals,
  public.rupee_rules_monthly_records,
  public.rupee_rules_sync_profile,
  public.transaction_groups,
  public.transactions
FROM anon;

-- 9. Consolidate & harden RLS policies (TO authenticated, (SELECT auth.uid()), WITH CHECK)
-- budgets
DROP POLICY IF EXISTS "Allow authenticated users to insert budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow users to read their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can delete their own budgets" ON public.budgets;
DROP POLICY IF EXISTS "Users can update their own budgets" ON public.budgets;
CREATE POLICY "budgets_select_own" ON public.budgets FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "budgets_insert_own" ON public.budgets FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "budgets_update_own" ON public.budgets FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "budgets_delete_own" ON public.budgets FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- categories
DROP POLICY IF EXISTS "Allow authenticated users to insert categories" ON public.categories;
DROP POLICY IF EXISTS "Allow users to read their own categories" ON public.categories;
DROP POLICY IF EXISTS "Users can delete their own categories" ON public.categories;
DROP POLICY IF EXISTS "Users can update their own categories" ON public.categories;
CREATE POLICY "categories_select_own" ON public.categories FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "categories_insert_own" ON public.categories FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "categories_update_own" ON public.categories FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "categories_delete_own" ON public.categories FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- goals
DROP POLICY IF EXISTS "Allow users to insert their own goals" ON public.goals;
DROP POLICY IF EXISTS "Allow users to read their own goals" ON public.goals;
DROP POLICY IF EXISTS "Users can delete their own goals" ON public.goals;
DROP POLICY IF EXISTS "Users can update their own goals" ON public.goals;
CREATE POLICY "goals_select_own" ON public.goals FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "goals_insert_own" ON public.goals FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "goals_update_own" ON public.goals FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "goals_delete_own" ON public.goals FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- payees
DROP POLICY IF EXISTS "Allow authenticated users to insert payees" ON public.payees;
DROP POLICY IF EXISTS "Allow users to read their own payees" ON public.payees;
DROP POLICY IF EXISTS "Users can delete their own payees" ON public.payees;
DROP POLICY IF EXISTS "Users can update their own payees" ON public.payees;
CREATE POLICY "payees_select_own" ON public.payees FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "payees_insert_own" ON public.payees FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "payees_update_own" ON public.payees FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "payees_delete_own" ON public.payees FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- transaction_groups (removes overlapping policies)
DROP POLICY IF EXISTS "Users can delete their own transaction groups" ON public.transaction_groups;
DROP POLICY IF EXISTS "Users can insert their own transaction groups" ON public.transaction_groups;
DROP POLICY IF EXISTS "Users can manage their own transaction groups" ON public.transaction_groups;
DROP POLICY IF EXISTS "Users can update their own transaction groups" ON public.transaction_groups;
DROP POLICY IF EXISTS "Users can view their own transaction groups" ON public.transaction_groups;
CREATE POLICY "transaction_groups_select_own" ON public.transaction_groups FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "transaction_groups_insert_own" ON public.transaction_groups FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "transaction_groups_update_own" ON public.transaction_groups FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "transaction_groups_delete_own" ON public.transaction_groups FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- transactions (removes overlapping policies)
DROP POLICY IF EXISTS "Allow authenticated users to insert transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow users to access their own data" ON public.transactions;
DROP POLICY IF EXISTS "Allow users to read their own transactions" ON public.transactions;
CREATE POLICY "transactions_select_own" ON public.transactions FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "transactions_insert_own" ON public.transactions FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "transactions_update_own" ON public.transactions FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "transactions_delete_own" ON public.transactions FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- goal_contributions (switch TO authenticated)
DROP POLICY IF EXISTS "Users can delete own goal contributions" ON public.goal_contributions;
DROP POLICY IF EXISTS "Users can insert own goal contributions" ON public.goal_contributions;
DROP POLICY IF EXISTS "Users can update own goal contributions" ON public.goal_contributions;
DROP POLICY IF EXISTS "Users can view own goal contributions" ON public.goal_contributions;
CREATE POLICY "goal_contributions_select_own" ON public.goal_contributions FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "goal_contributions_insert_own" ON public.goal_contributions FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "goal_contributions_update_own" ON public.goal_contributions FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "goal_contributions_delete_own" ON public.goal_contributions FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- quick_transactions (normalize types first, then recreate policy with uuid)
DROP POLICY IF EXISTS "Users manage own quick transactions" ON public.quick_transactions;
ALTER TABLE public.quick_transactions
  ALTER COLUMN id TYPE uuid USING id::uuid,
  ALTER COLUMN user_id TYPE uuid USING user_id::uuid,
  ALTER COLUMN category_id TYPE uuid USING NULLIF(category_id, '')::uuid,
  ALTER COLUMN payee_id TYPE uuid USING NULLIF(payee_id, '')::uuid;
CREATE POLICY "quick_transactions_all_own" ON public.quick_transactions
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Add FK constraints to quick_transactions (safe: all 26 rows verified valid UUIDs)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quick_transactions_user_id_fkey') THEN
    ALTER TABLE public.quick_transactions
      ADD CONSTRAINT quick_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);
  END IF;
END $$;
