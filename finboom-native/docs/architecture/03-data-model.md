# Data Model

The native app uses the **same Supabase tables** as the web app - no schema
changes (except the additive `device_tokens` table for push; see
`docs/backend/01-main-repo-changes.md`). Definitions below mirror the main repo
`supabase/schema.sql`.

Common columns: every user table has `id uuid` (PK), `user_id text` (Clerk id),
`created_at timestamptz`, `updated_at timestamptz` (auto-updated by trigger).
Most also have `profile_id uuid` referencing `profiles(id)`.

## Tables synced offline

These 11 tables are cached locally (the `DATA_STORES` registry in
`src/lib/offline/db.ts`):

### profiles
- `name text`, `type text` in (`personal`, `spouse`, `parent`, `child`,
  `business`), `is_default boolean`.

### assets
- `profile_id`, `name text`, `asset_class text`, `current_value numeric`,
  `invested_value numeric`, `currency text` (default `INR`), `units numeric?`,
  `notes text?`.

### liabilities
- `profile_id`, `name text`, `liability_type text`, `outstanding_amount numeric`,
  `original_amount numeric`, `interest_rate numeric`, `emi_amount numeric?`,
  `currency text`, `start_date date?`, `end_date date?`, `notes text?`.

### transactions
- `profile_id`, `type text` in (`income`, `expense`), `category text`,
  `amount numeric`, `currency text`, `description text?`,
  `date date` (default today).

### goals
- `profile_id`, `name text`, `target_amount numeric`, `current_amount numeric`,
  `currency text`, `target_date date`, `inflation_rate numeric` (default 6),
  `linked_assets text[]` (default `{}`), `notes text?`.

### snapshots
- `profile_id`, `total_assets numeric`, `total_liabilities numeric`,
  `net_worth numeric`, `asset_breakdown jsonb` (default `{}`), `currency text`,
  `snapshot_date date` (default today).
- Offline pull override: newest first, capped at 60 rows.

### budgets
- `profile_id`, `month text`, `category text`, `amount numeric`.
- Unique on (`user_id`, `profile_id`, `month`, `category`).

### parties
- `name text`, `phone text?`, `notes text?`.

### party_transactions
- `party_id uuid` (FK -> parties, cascade delete), `type text` in (`lent`,
  `received_back`, `borrowed`, `paid_back`), `amount numeric`, `currency text`,
  `date date`, `due_date date?`, `notes text?`,
  `linked_transaction_id uuid?` (FK -> transactions).

### health_checks
- `profile_id`, `has_term_insurance boolean`, `term_insurance_cover numeric`,
  `has_health_insurance boolean`, `health_insurance_cover numeric`,
  `emergency_fund_months numeric`, `monthly_expenses numeric`.
- Feeds the Wealth Check score (`src/lib/finance/wealth-check.ts`).

### sips
- `profile_id`, `name text`, `fund_name text?`, `amount numeric`,
  `currency text`, `sip_day integer` (1-31), `active boolean`,
  `reminder_enabled boolean`, `notes text?`.

## Tables NOT synced offline

### shared_access
- `profile_id uuid` (FK cascade), `owner_user_id text`,
  `shared_with_email text`, `permission text` in (`view`, `edit`).
- No UI on web yet; out of scope for v1 (see `docs/overview/01-vision-scope.md`).
  Not in `DATA_STORES`, so it is not cached locally.

### notifications, push_subscriptions
- Server-side concerns. The native app does not cache these; it receives push
  via `device_tokens` (new) and reads the in-app bell via a direct query if
  needed. See `docs/native/01-push-notifications.md`.

## TypeScript types

Reuse the shared types from the web app's `src/lib/types.ts` verbatim - they
already describe these rows and carry no browser dependencies. See
`docs/features/03-reusable-logic.md`.

## RLS (security)

Every table enables RLS with an owner policy:

```sql
create policy "<table>_owner_all" on <table> for all to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id)
  with check ((select auth.jwt() ->> 'sub') = user_id);
```

`shared_access` scopes by `owner_user_id` instead. The native client must send
the Clerk token (see `docs/foundation/03-data-layer-supabase.md`) for these to
resolve to the signed-in user.
