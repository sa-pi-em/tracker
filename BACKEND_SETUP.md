# Supabase account sync

The app remains a static GitHub Pages site. Supabase adds optional email/password accounts and stores each account's study data in a private row. The tracker also keeps a local browser copy.

## Completed

- Supabase project created in the South Asia (Mumbai) region.
- `supabase/schema.sql` applied successfully. The `study_data` table has row-level security policies that restrict each row to its signed-in owner.
- `backend-config.js` contains this project's URL and public publishable key. It must never contain a service-role or secret key.

## Use cloud sync

The Supabase Site URL and allowed redirect are set to `https://sa-pi-em.github.io/tracker/`. Open the [live tracker](https://sa-pi-em.github.io/tracker/), choose **Connect**, create an account, confirm the email, and sign in.

## Existing progress

When both copies contain data, the account dialog lets you merge, use the account copy, or replace it with the browser copy. Merging combines checked levels, wheel topics and personal events. GATE DA uses the same progress field with its own course ID. The official schedule is part of the website and needs no database setup.

The tracker removes retired study sessions, ratings, timers, custom exam dates and fully unchecked topics from the browser on load and from the signed-in account on sync. Cleanup uses the existing row and checks its modification time before writing.

## Scheduled reminders

The live project has the following setup. To reproduce it on another project, update the project and site URLs in the SQL, function and browser config first.

1. After `supabase/schema.sql`, apply [reminders.sql](supabase/reminders.sql) in a Supabase project with Vault. It creates private channel and delivery receipt tables. The five-minute job skips the Edge Function when no one has opted in. Receipts expire after three days.
2. Save a transactional email API key as `BREVO_API_KEY` and a verified sender address as `BREVO_SENDER` in Edge Function Secrets. Replace the key before expiry or if Brevo deactivates it for inactivity.
3. Deploy with `supabase functions deploy fieldnote-reminders` from this directory after linking the project. The function checks user tokens with Supabase Auth and validates scheduled calls with a separate secret in Vault. The included function config delegates verification to those checks. Vault also holds the generated Web Push signing keys.
4. Open Calendar → Reminders on the HTTPS site after signing in. Email goes only to the verified account address. Browser push is per device. Both may include event titles and times. Neither includes event notes. Preferences are separate from progress backups.

The site and function share [rules.js](supabase/functions/fieldnote-reminders/rules.js). Redeploy both after changing the timetable or message rules. Run `node --test tests/reminders.test.js` to verify timing without sending anything.

## Security

The publishable key is intended for browser use. Row-level security protects the database table. Do not remove those policies or put a service-role/secret key in this site or its GitHub repository. Local browser saving remains available if cloud sync is unavailable.
