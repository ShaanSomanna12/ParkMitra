# Supabase Auth Setup

The web app uses Supabase Auth for signup/sign-in. FastAPI validates Supabase
access tokens and loads the user's role from `public.accounts`. Existing FastAPI
routes and PostgreSQL access remain in place.

## Configure

- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in
  `frontend/.env.local`. The URL must be the project root, such as
  `https://your-project-ref.supabase.co`, not a `/rest/v1` URL.
- Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `DATABASE_URL` in
  `backend/.env`. Use the publishable/anon key, never the service-role key.
- Run `database/schema.sql` on a new Supabase database, then run
  `database/migrations/20261122_supabase_auth_accounts.sql`.
- Keep Supabase email confirmation enabled. The trigger links Auth users to
  existing accounts by email; disabling confirmation can let someone claim an
  existing account address.
- Restart Vite and FastAPI after changing environment variables.

## Test in the website

1. Start FastAPI from `backend` with `python -m uvicorn app.main:app --reload`.
2. Start the frontend from `frontend` with `npm run dev`.
3. Open the Vite URL, register a test account, then sign in.
4. Confirm the login redirects to the home page and protected API requests work.

Confirm the email before signing in.
New accounts receive the `user` role. To test owner login, promote the test
account manually in Supabase SQL Editor, then sign out and back in:

```sql
update public.accounts
set role = 'owner'
where email = lower('your-test-owner@example.com');
```

Owner role is intentionally not granted from browser-supplied signup metadata.
