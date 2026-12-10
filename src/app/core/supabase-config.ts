/**
 * Connection settings from the Supabase dashboard:
 * Project Settings → API (or "Connect" at the top) → Project URL, and the publishable key
 * (starts with `sb_publishable_`; the older "anon public" key works too).
 *
 * These values are meant to be in the website: they are not secret. Who may read and change what
 * is controlled by the row level security rules in supabase/schema.sql.
 * Never put the secret / service_role key here.
 */
export const SUPABASE_URL = 'https://hfxxytgyltcrqbgyvqge.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_aYAqOmMHqvuWtGJh1eQCag_dGCwNr5T';

/** Tables in the database (see supabase/schema.sql). */
export const TABLES = {
  /** One row per patient, keyed by phone. */
  patients: 'patients',
  /** One row per booking, keyed by id. */
  bookings: 'bookings',
  /** Clinic settings; the row with key 'schedule' holds weekly hours, slot length and per-date lunch breaks. */
  settings: 'settings',
} as const;

export const SCHEDULE_KEY = 'schedule';

export const isSupabaseConfigured = () => SUPABASE_URL.startsWith('https://') && !SUPABASE_KEY.startsWith('PASTE_');
