# Supabase (Postgres database)

All clinic data — patients, bookings and the doctor's weekly hours — is stored in Supabase.
Every change shows up live on every open phone or computer (Supabase Realtime).

- Connection settings: `src/app/core/supabase-config.ts`
- Read/write code: `src/app/core/clinic-store.ts` (the pages only call its methods)
- Tables, access rules and live updates: `supabase/schema.sql`
- One-off copy of the old Firebase data: `scripts/copy-firebase-to-supabase.mjs`

Until `supabase-config.ts` is filled in, the app keeps data in the browser (localStorage).

## Setting it up (once)

1. Create a project at https://supabase.com/dashboard (region **Mumbai `ap-south-1`** or **Singapore `ap-southeast-1`** is closest to the clinic).
2. **SQL Editor → New query**: paste all of `supabase/schema.sql` and press **Run**.
3. **Project Settings → API** (or **Connect**): copy the **Project URL** and the **publishable key**
   (`sb_publishable_…`, or the older "anon public" key) into `src/app/core/supabase-config.ts`.
   Never use the secret / `service_role` key in the website.
4. Copy the existing data from Firebase:
   ```powershell
   node scripts/copy-firebase-to-supabase.mjs
   ```
   (`--dry-run` only shows what it would copy.) It can be run again safely; Firebase is left unchanged.
5. `npm start`, open http://localhost:4200, and check that bookings appear. Then deploy (Vercel builds from this folder).

## Tables

### `patients` — one row per patient
| Column       | Type        | Example                    |
|--------------|-------------|----------------------------|
| `phone`      | text (key)  | `9876543210`               |
| `name`       | text        | `Priya R`                  |
| `created_at` | timestamptz | `2026-12-09 10:15:00+00`   |

### `bookings` — one row per appointment
| Column          | Type        | Notes |
|-----------------|-------------|-------|
| `id`            | text (key)  | |
| `phone`, `name` | text        | patient |
| `date`          | date        | `YYYY-MM-DD` |
| `time`          | text        | `HH:mm` (24h) |
| `minutes`       | integer     | session length |
| `status`        | text        | `pending` · `confirmed` · `declined` · `cancelled` · `expired` · `completed` |
| `booked_by`     | text        | `patient` or `doctor` |
| `created_at`    | timestamptz | |
| `reason`, `note`| text        | optional, from the patient |
| `decided_at`, `doctor_note` | timestamptz, text | optional, the doctor's answer |
| `completed_by`  | text        | optional: `auto` or `doctor` |
| `cancelled_by`  | text        | optional: `patient` or `doctor` |
| `patient_seen`  | boolean     | optional: `false` until the patient has seen an update |
| `change`        | jsonb       | optional: the patient's cancel/reschedule request `{type, date?, time?, note?, requestedAt}` |
| `change_result` | jsonb       | optional: the latest change `{type, outcome, fromDate?, fromTime?, doctorNote?, at}` |

### `settings`
One row, `key = 'schedule'`, whose `value` (jsonb) is:
| Field            | Notes |
|------------------|-------|
| `slotMinutes`    | 15, 20, 30, 45 or 60 |
| `days`           | list of 7, index 0 = Sunday: `{open, start, end, lunch}` — `lunch` is `{start, end}` or `null` |
| `lunchOverrides` | `"YYYY-MM-DD": {start, end}`, or `null` for no lunch that date |

## Access rules

Same as the old Firebase rules: anyone with the site can read all three tables and add or change rows;
every write is checked by the table's CHECK constraints (phone format, status values, note length…),
and nothing can be deleted. To change them, edit `supabase/schema.sql` and run it again in the SQL Editor.

## Before going live with real patients

Login is by phone number with no OTP and no Supabase Auth, so the rules cannot tell one patient from another
or from the doctor: anyone who has the publishable key (it is in the website) could read every booking.
For real patient data, add **Supabase Auth (phone sign-in with OTP)** and change the row level security
policies so a patient reads only their own bookings and only the doctor's account can change the schedule
or answer requests.

Free Supabase projects pause after a week with no activity; upgrade or open the dashboard to resume it.
