# Goal Contributions — Supabase Table & Sync Plan

Local SQLite (`goal_contributions`) is implemented first so users can record savings deposits immediately with full offline history. This document outlines the Supabase schema and sync integration for when you are ready to enable cloud sync.

## 1. Supabase SQL Schema

Run the following SQL in the Supabase SQL Editor:

```sql
create table if not exists public.goal_contributions (
  id uuid primary key,
  goal_id uuid not null references public.goals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null check (amount > 0),
  note text,
  date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted boolean not null default false
);

create index if not exists idx_goal_contributions_goal_user
  on public.goal_contributions (goal_id, user_id, deleted, date desc);

create index if not exists idx_goal_contributions_user_updated
  on public.goal_contributions (user_id, updated_at desc);

alter table public.goal_contributions enable row level security;

create policy "Users can view own goal contributions"
  on public.goal_contributions for select
  using (auth.uid() = user_id);

create policy "Users can insert own goal contributions"
  on public.goal_contributions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own goal contributions"
  on public.goal_contributions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own goal contributions"
  on public.goal_contributions for delete
  using (auth.uid() = user_id);
```

## 2. Optional Server Trigger (Recommended)

Keep `goals.current_amount` consistent on the server if multiple devices write contributions concurrently:

```sql
create or replace function public.recalculate_goal_current_amount()
returns trigger as $$
begin
  update public.goals
  set current_amount = coalesce((
    select sum(amount)
    from public.goal_contributions
    where goal_id = coalesce(new.goal_id, old.goal_id)
      and user_id = coalesce(new.user_id, old.user_id)
      and deleted = false
  ), 0)
  where id = coalesce(new.goal_id, old.goal_id)
    and user_id = coalesce(new.user_id, old.user_id);
  return coalesce(new, old);
end;
$$ language plpgsql;

create trigger trg_goal_contributions_recalc
after insert or update or delete on public.goal_contributions
for each row execute function public.recalculate_goal_current_amount();
```

> **Note for existing goals:** Before enabling the trigger above, backfill one opening-balance row per goal where `current_amount > 0` and no `goal_contributions` exist yet (with `note = 'Initial balance'`). Otherwise recalculating from an empty `goal_contributions` table would reset `current_amount` to `0`.

## 3. Sync Service Integration (`src/services/syncService.ts`)

1. Add `STORAGE_KEYS.LAST_SYNC_GOAL_CONTRIBUTIONS` in `src/constants/`.
2. Add `syncGoalContributions(userId)` following the existing `syncGoals` / `syncTransactions` pattern:
   - **Push:** Select rows from local SQLite `goal_contributions` where `sync_status = 1` and `user_id = ?`.
     - Upsert active rows (`deleted = 0`) to `public.goal_contributions`.
     - Upsert soft-deleted rows (`deleted = 1`) with `deleted: true`.
     - Mark pushed rows `sync_status = 0`.
   - **Pull:** Fetch rows from `public.goal_contributions` where `user_id = ?` and `updated_at > lastSync`.
     - Insert/replace into local SQLite with `sync_status = 0` (`updateGoalTotal = false` when syncing goals separately, or recalculate `goals.current_amount` from active contributions if adopting contributions as source of truth).
   - Update `LAST_SYNC_GOAL_CONTRIBUTIONS`.
3. Call `syncGoalContributions(userId)` after `syncGoals(userId)` inside `syncService.ts` and `handleGoalSync` (so foreign key `goal_id` always exists on Supabase first).

## 4. Rollout Checklist

- [ ] Run SQL schema + RLS policies in Supabase (`jexpense` project, `zmhdqtwquiznsplclwse`).
- [ ] Backfill opening-balance rows for existing goals with `current_amount > 0`.
- [ ] Enable `trg_goal_contributions_recalc` trigger (optional).
- [x] Wire `syncGoalContributions(userId)` into `src/services/sync/goalSync.ts`, `TABLES.GOAL_CONTRIBUTIONS`, and `STORAGE_KEYS.LAST_SYNC_GOAL_CONTRIBUTIONS`.
- [ ] Test add, delete, offline queue, and cross-device sync (iPhone / iPad / Android).
