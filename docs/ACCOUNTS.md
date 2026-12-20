# Optional User Accounts & Diary Sync

MIZANUTRA remains fully functional as a static, local-only website when a visitor is logged out or when Supabase credentials are not configured. Accounts exist solely to let visitors optionally sync their Daily Meal Diary across devices.

## Sync status and security

### How authentication works
- Uses Supabase Auth with **PKCE** (`flowType: 'pkce'`), `persistSession: true`, `autoRefreshToken: true`, and `detectSessionInUrl: true`.
- Email sign-up confirmation links and password reset links redirect to `https://mizanutra.cv/#/account`.
- When Supabase returns `?code=...` in the query string, `AuthProvider` waits until the session is established and then removes the auth query parameters with `history.replaceState` while keeping the current `#/route` intact.
- When the `PASSWORD_RECOVERY` auth event fires, the Account page opens a "Set a New Password" form and updates the user password via `supabase.auth.updateUser({ password })`.
- Sign-up requires checking the explicit consent box confirming that meal diary data is stored on Supabase servers for cross-device syncing.

### Where keys go
- Put your project URL and **public client key** in `src/config/supabase.ts`:
  - `SUPABASE_URL`
  - `SUPABASE_PUBLIC_KEY`
- While either value still contains its placeholder (`"PASTE_SUPABASE_URL"` or `"PASTE_SUPABASE_PUBLIC_KEY"`), all account features remain disabled, the login button stays hidden, `/#/account` renders the 404 view, and the diary runs purely in `localStorage`.
- Never place any private, admin, or privileged database key in this repository or in any browser code.

### Required database schema & Row Level Security (RLS)
Create `public.diary_entries` in your Supabase SQL editor. **RLS is mandatory.** The browser client never sends `user_id`; Postgres populates it automatically via `DEFAULT auth.uid()`.

```sql
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entry_date date not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, entry_date)
);

alter table public.diary_entries enable row level security;

create policy "Users can read own diary entries"
  on public.diary_entries for select
  using (auth.uid() = user_id);

create policy "Users can insert own diary entries"
  on public.diary_entries for insert
  with check (auth.uid() = user_id);

create policy "Users can update own diary entries"
  on public.diary_entries for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own diary entries"
  on public.diary_entries for delete
  using (auth.uid() = user_id);
```

### Supabase Auth URL configuration
In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `https://mizanutra.cv`
- **Redirect URLs**: add `https://mizanutra.cv/#/account`

### Manual sync behavior
- **Logged out**: diary entries stay in browser `localStorage` only.
- **Logged in**: edits save locally immediately and sync to `public.diary_entries` via a debounced `upsert` on `(user_id, entry_date)`. The banner displays **Saved**, **Saving…**, or **Offline** (with a **Retry** button on failure).
- **First login with local entries**: explicitly asks `"Import my local diary to my account?"` (Yes / No). Conflicting dates are never overwritten silently — the user chooses **Keep local** or **Keep server**.
- **Privacy controls**: the Account page provides **Export my diary (JSON)** and **Delete all my diary data** (with an in-page confirmation step).

### Manual test: verify two accounts never see each other's diary
1. Open the app in Browser Window A, sign up/log in as **User A**, open **Daily Meal Diary**, and log a distinctive dish (e.g., *Couscous Algérois*) on today's date. Confirm status shows **Saved**.
2. Open an incognito window (Browser Window B), sign up/log in as **User B**, and open **Daily Meal Diary** for the same date. Confirm **User A's** dish is **not** visible.
3. Log a different dish as **User B** (e.g., *Chorba Frik*) and confirm **Saved**.
4. Switch back to Browser Window A, refresh the page, and confirm **User A** still sees only *Couscous Algérois* and never sees *Chorba Frik*.
5. (Optional) Open the browser console as **User B** and run a `select` on `diary_entries` via the client: verify only User B's rows are returned.
6. Test deletion: on **User B's** Account page, click **Delete all my diary data** and confirm. Verify User B's rows disappear while **User A's** entries remain intact.
