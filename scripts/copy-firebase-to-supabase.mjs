// Copies all clinic data (patients, bookings, schedule) from the old Firebase Realtime Database
// into Supabase. Run it once, after supabase/schema.sql has been run and
// src/app/core/supabase-config.ts is filled in:
//
//   node scripts/copy-firebase-to-supabase.mjs --dry-run   (only reads Firebase and shows what it would copy)
//   node scripts/copy-firebase-to-supabase.mjs             (copies)
//
// Safe to run more than once: rows are matched by phone / id, so they are updated, never doubled.
// Nothing in Firebase is changed or deleted.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const FIREBASE_DB = 'https://physio-866fb-default-rtdb.asia-southeast1.firebasedatabase.app';
const dryRun = process.argv.includes('--dry-run');

// ---------- read Firebase (its rules allow public reads of these three paths) ----------
async function readFirebase(path) {
  const res = await fetch(`${FIREBASE_DB}/${path}.json`);
  if (!res.ok) throw new Error(`Firebase ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

const [patientsRaw, bookingsRaw, scheduleRaw] = await Promise.all([
  readFirebase('patients'),
  readFirebase('bookings'),
  readFirebase('settings/schedule'),
]);

// ---------- convert to Supabase rows (same as clinic-store.ts) ----------
const orNull = (v) => (v === undefined ? null : v);

const patients = Object.values(patientsRaw ?? {}).map((p) => ({
  phone: p.phone,
  name: p.name,
  created_at: p.createdAt ?? new Date().toISOString(),
}));

const bookings = Object.entries(bookingsRaw ?? {}).map(([key, b]) => ({
  id: b.id ?? key,
  phone: b.phone,
  name: b.name,
  date: b.date,
  time: b.time,
  minutes: orNull(b.minutes),
  status: b.status === 'booked' ? 'confirmed' : b.status, // very old data used 'booked'
  booked_by: b.bookedBy,
  created_at: b.createdAt ?? new Date().toISOString(),
  completed_by: orNull(b.completedBy),
  reason: orNull(b.reason),
  note: orNull(b.note),
  decided_at: orNull(b.decidedAt),
  doctor_note: orNull(b.doctorNote),
  patient_seen: orNull(b.patientSeen),
  change: orNull(b.change),
  change_result: orNull(b.changeResult),
  cancelled_by: orNull(b.cancelledBy),
}));

// Firebase saved "no lunch break" as false and could turn the 7 days into an object — store it cleanly.
let schedule = null;
if (scheduleRaw) {
  const days = (Array.isArray(scheduleRaw.days) ? scheduleRaw.days : Object.values(scheduleRaw.days ?? {})).map((d) => ({
    ...d,
    lunch: d.lunch === false ? null : d.lunch,
  }));
  const lunchOverrides = Object.fromEntries(
    Object.entries(scheduleRaw.lunchOverrides ?? {}).map(([k, v]) => [k, v === false ? null : v]),
  );
  schedule = { ...scheduleRaw, days, lunchOverrides };
}

console.log(`Firebase has ${patients.length} patients, ${bookings.length} bookings, schedule: ${schedule ? 'yes' : 'no'}.`);
if (dryRun) {
  console.log('Dry run: nothing was written to Supabase.');
  process.exit(0);
}

// ---------- write to Supabase ----------
const here = dirname(fileURLToPath(import.meta.url));
const config = readFileSync(join(here, '..', 'src', 'app', 'core', 'supabase-config.ts'), 'utf8');
const url = config.match(/SUPABASE_URL\s*=\s*'([^']*)'/)?.[1];
const key = config.match(/SUPABASE_KEY\s*=\s*'([^']*)'/)?.[1];
if (!url?.startsWith('https://') || !key || key.startsWith('PASTE_')) {
  console.error('Fill in SUPABASE_URL and SUPABASE_KEY in src/app/core/supabase-config.ts first.');
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

async function upsertAll(table, rows) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from(table).upsert(rows.slice(i, i + 500));
    if (error) throw new Error(`${table}: ${error.message}${error.details ? ` (${error.details})` : ''}`);
  }
}

await upsertAll('patients', patients);
await upsertAll('bookings', bookings);
if (schedule) await upsertAll('settings', [{ key: 'schedule', value: schedule, updated_at: new Date().toISOString() }]);

// ---------- check ----------
const count = async (table) => {
  const { count: n, error } = await supabase.from(table).select('*', { count: 'exact', head: true });
  if (error) throw new Error(`${table}: ${error.message}`);
  return n;
};
console.log(`Supabase now has ${await count('patients')} patients and ${await count('bookings')} bookings. Done.`);
