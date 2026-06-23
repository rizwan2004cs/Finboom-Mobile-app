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
`src/app/api/push/subscribe/route.ts` auth pattern:

```ts
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";
import { auth } from "@clerk/nextjs/server";

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token, platform } = await request.json();
  if (!token || !["ios", "android"].includes(platform)) {
    return NextResponse.json({ error: "Invalid token" }, { status: 400 });
  }

  const supabase = createClient(await cookies());
  const { error } = await supabase
    .from("device_tokens")
    .upsert({ user_id: userId, token, platform }, { onConflict: "token" });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
```

Add a `DELETE` handler too (remove a token on sign-out), like the subscribe
route's delete.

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

## 6. Privacy/terms + account deletion (shared blocker)

See `docs/release/03-privacy-terms.md`: add `/privacy` and `/terms` pages and
make in-app account deletion remove all user rows (now including
`device_tokens`).

## DoD

A row inserted into `device_tokens` from the app receives a push when the cron
runs; both web and native channels deliver.
