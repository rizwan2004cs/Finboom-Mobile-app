# Main Repo Changes

The native app reuses the existing backend. Only a few **additive** changes are
needed in the web repo (`finboom`). Nothing existing is removed.

## 1. Confirm Clerk -> Supabase RLS is on

The native client sends the Clerk token to Supabase (see
`docs/foundation/03-data-layer-supabase.md`). For RLS-protected reads to return
rows, complete the rollout in the main repo `docs/SECURITY-RLS-ROLLOUT.md`:
Clerk as a Supabase Third-Party Auth provider, `NEXT_PUBLIC_SUPABASE_CLERK_AUTH=true`,
and the policies from `supabase/schema.sql` applied. This is already designed;
just verify it is live in production.

## 2. Device tokens table (new migration)

`supabase/migrations/<timestamp>_device_tokens.sql`:

```sql
create table if not exists device_tokens (
  id uuid default gen_random_uuid() primary key,
  user_id text not null,
  token text not null unique,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists idx_device_tokens_user_id on device_tokens(user_id);

alter table device_tokens enable row level security;
create policy "device_tokens_owner_all" on public.device_tokens
  for all to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id)
  with check ((select auth.jwt() ->> 'sub') = user_id);
```

## 3. Register-device route (new)

`src/app/api/push/register-device/route.ts` - mirrors the existing
`src/app/api/push/subscribe/route.ts` auth pattern.

> Important - auth source for mobile: the native app authenticates with a
> **Clerk Bearer token in the `Authorization` header**, not cookies. Two things
> follow:
>
> 1. `clerkMiddleware` must run for `/api/push/*` (and `/api/account/*`) so
>    `auth()` reads the Bearer token. Confirm the `matcher` covers these routes.
> 2. A cookie-based Supabase server client (`createClient(await cookies())`)
>    will have **no** Clerk JWT, so `auth.jwt() ->> 'sub'` is null in Postgres
>    and the RLS `with check` rejects the insert. Either build the Supabase
>    client with the request's Bearer token, or write with an admin/service
>    client scoped to the `userId` already resolved from `auth()`. The example
>    below uses the admin client (the write is safe because `userId` comes from
>    the verified Clerk session, and `token` is upserted on its unique key).

```ts
import { NextResponse } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin"; // service-role client
import { auth } from "@clerk/nextjs/server";

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token, platform } = await request.json();
  if (!token || !["ios", "android"].includes(platform)) {
    return NextResponse.json({ error: "Invalid token" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("device_tokens")
    .upsert({ user_id: userId, token, platform }, { onConflict: "token" });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

// Remove a token on sign-out. The app sends the token it registered.
export async function DELETE(request: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token } = await request.json();
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("device_tokens")
    .delete()
    .match({ user_id: userId, token }); // scope delete to the caller

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
```

The app must call `DELETE /api/push/register-device` during sign-out (before the
Clerk token is cleared) - see the sign-out sequence in
`docs/foundation/02-auth-clerk.md`.

## 4. Native push send path

Extend `src/lib/notifications/generate.ts` so that, after the existing web-push
loop, it also sends to native tokens via the Expo Push API:

```ts
async function sendExpoPush(
  tokens: string[],
  p: { title: string; body: string; url: string },
) {
  if (tokens.length === 0) return;
  const messages = tokens.map((to) => ({
    to, title: p.title, body: p.body, data: { url: p.url }, sound: "default",
  }));
  await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.EXPO_ACCESS_TOKEN
        ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }
        : {}),
    },
    body: JSON.stringify(messages),
  });
}
```

- Fetch the user's tokens from `device_tokens` where `user_id` matches, the same
  place the function already loads `push_subscriptions`.
- Handle the Expo receipt error `DeviceNotRegistered` by deleting that token,
  mirroring how the web flow prunes `410 Gone` web-push endpoints.

This keeps both channels working: browser PWA users via VAPID, native app users
via Expo/FCM/APNs. No changes are needed to the cron entrypoints
(`src/app/api/cron/notifications/route.ts`, `weekly-summary`) - they call the
generator.

## 5. New env (web repo, Vercel)

- `EXPO_ACCESS_TOKEN` (optional) - only if you enable Expo's enhanced push
  security. Sending to Expo push tokens otherwise needs no server secret.

Add it to `.env.example` if used.

## 6. Account-deletion endpoint (new, Apple 5.1.1(v) blocker)

In-app deletion must remove ALL user data, including **server-only tables the
native app cannot touch via RLS** (`notifications`, `push_subscriptions`) and the
**Clerk user** itself. Do this in one server endpoint rather than many client
round-trips.

`src/app/api/account/delete/route.ts`:

```ts
import { NextResponse } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { auth, clerkClient } from "@clerk/nextjs/server";

// Every table that carries this user's data.
const USER_TABLES = [
  "assets", "liabilities", "transactions", "goals", "budgets",
  "snapshots", "parties", "party_transactions", "profiles",
  "health_checks", "sips", "device_tokens", "notifications",
  "push_subscriptions", "shared_access",
];

export async function POST() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = createAdminClient();
  for (const table of USER_TABLES) {
    // shared_access is keyed by owner_user_id; the rest by user_id.
    const col = table === "shared_access" ? "owner_user_id" : "user_id";
    const { error } = await supabase.from(table).delete().eq(col, userId);
    if (error) return NextResponse.json({ error: `${table}: ${error.message}` }, { status: 500 });
  }

  // Finally delete the identity so the account is truly gone.
  await (await clerkClient()).users.deleteUser(userId);
  return NextResponse.json({ success: true });
}
```

Notes:
- `party_transactions` cascades from `parties`, but deleting it explicitly first
  (or relying on the FK cascade) both work; keep order safe if you drop the
  cascade.
- The app calls `POST ${EXPO_PUBLIC_API_BASE_URL}/api/account/delete` with the
  Clerk Bearer token, then runs its local `clearAllStores()` + `signOut()` (see
  `docs/features/02-screens-spec.md` #12 and `docs/foundation/02-auth-clerk.md`).
- This same endpoint fixes the web ROADMAP's "delete misses some tables" gap.

## 7. Privacy/terms (shared blocker)

See `docs/release/03-privacy-terms.md`: add `/privacy` and `/terms` pages. In-app
account deletion (section 6 above) must remove all user rows, including
`device_tokens`.

## DoD

A row inserted into `device_tokens` from the app receives a push when the cron
runs; both web and native channels deliver.
