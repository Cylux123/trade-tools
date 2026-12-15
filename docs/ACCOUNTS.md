# Accounts (sign up and sign in)

The app opens on a welcome screen (`app/src/welcome.html`): create an account, sign in, or skip for now.
Skip is there because Apple's review guideline 5.1.1(v) expects apps without account-based features to work without a login; revisit before submission.

## Two modes
- **Preview mode** (`app/src/config.js` empty): details are saved on the phone only. No password, nothing leaves the phone.
- **Server mode** (`config.js` filled in): email and password accounts on Supabase Auth, over plain `fetch` (`app/src/auth.js`). No library.

## Setting up Supabase (owner does this; free plan, no card)
1. Make an account at supabase.com and a project called `trade-tools`.
2. Project Settings → API: copy the **Project URL** and the **anon / publishable** key into `app/src/config.js`. These two are meant to be public. Never commit the `service_role` key or the database password: this repository is public.
3. Authentication → Providers → Email: keep it on. Decide whether to require email confirmation (default on). The app handles both.
4. SQL Editor: run this once so "Delete my account" works (App Store guideline 5.1.1(v) requires deletion inside the app):

```sql
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin delete from auth.users where id = auth.uid(); end; $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
```
5. Authentication → URL Configuration: add the site URL and the app's redirect once the password-reset link needs one.

## What is stored where
- Server: email, password hash (Supabase), and the name, business and phone sent at sign up.
- Phone only: jobs, customers, quotes, invoices, photos, and the login tokens (`tt-session`, kept out of backup files).

## Known gaps
- The auth code is tested only against a small mock of Supabase Auth (`/home/claude/scripts/e2e_account.py`), not a real project.
- Login tokens sit in localStorage; move them to the iOS Keychain before launch.
- Free Supabase projects pause after a week of no activity; sign in fails until resumed (Dashboard → Resume project).
- Password reset email links need the redirect URL set (step 5) and a page to land on.
- A privacy policy page is needed before App Store submission (emails are personal data).
- Signing out keeps jobs on the phone, so two people sharing a phone would share data.
- Sign in with Apple is not offered; check guideline 4.8 before adding Google or other social logins.
