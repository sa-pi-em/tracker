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

The tracker removes retired study sessions, ratings, timers, custom exam dates and fully unchecked topics from the browser on load and from the signed-in account on sync. Cleanup uses the existing row and checks its modification time before writing. No SQL migration is needed.

## Security

The publishable key is intended for browser use. Row-level security protects the database table. Do not remove those policies or put a service-role/secret key in this site or its GitHub repository. Local browser saving remains available if cloud sync is unavailable.
