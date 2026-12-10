# Firebase (Realtime Database)

All clinic data — patients, bookings and the doctor's weekly hours — is stored in Firebase Realtime Database
(project `physio-866fb`, database `physio-866fb-default-rtdb`, location Singapore `asia-southeast1`).
Every change shows up live on every open phone or computer.

- Connection settings: `src/app/core/firebase-config.ts`
- Read/write code: `src/app/core/clinic-store.ts` (the pages only call its methods)
- Security rules: `database.rules.json`
- View the data: https://console.firebase.google.com/project/physio-866fb/database/physio-866fb-default-rtdb/data

## Tables

### `patients/{phone}` — one entry per patient
| Field       | Type   | Example                    |
|-------------|--------|----------------------------|
| `phone`     | string | `9876543210`               |
| `name`      | string | `Priya R`                  |
| `createdAt` | string | `2026-12-09T10:15:00.000Z` |

### `bookings/{id}` — one entry per appointment
| Field          | Type    | Notes |
|----------------|---------|-------|
| `id`           | string  | same as the key |
| `phone`, `name`| string  | patient |
| `date`         | string  | `YYYY-MM-DD` |
| `time`         | string  | `HH:mm` (24h) |
| `minutes`      | number  | session length |
| `status`       | string  | `pending` · `confirmed` · `declined` · `cancelled` · `expired` · `completed` |
| `bookedBy`     | string  | `patient` or `doctor` |
| `createdAt`    | string  | ISO time |
| `reason`, `note` | string | optional, from the patient |
| `decidedAt`, `doctorNote` | string | optional, the doctor's answer |
| `completedBy`  | string  | optional: `auto` or `doctor` |
| `cancelledBy`  | string  | optional: `patient` or `doctor` |
| `patientSeen`  | boolean | optional: `false` until the patient has seen an update |
| `change`       | object  | optional: the patient's cancel/reschedule request `{type, date?, time?, note?, requestedAt}` |
| `changeResult` | object  | optional: the latest change `{type, outcome, fromDate?, fromTime?, doctorNote?, at}` |

Optional fields that are not set are simply missing from the entry.

### `settings/schedule`
| Field            | Type   | Notes |
|------------------|--------|-------|
| `slotMinutes`    | number | 15, 20, 30, 45 or 60 |
| `days`           | list of 7 | index 0 = Sunday: `{open, start, end, lunch}` — `lunch` is `{start, end}`, or `false` for no lunch break |
| `lunchOverrides` | object | `"YYYY-MM-DD": {start, end}`, or `false` for no lunch that date |

## Changing the rules

Edit `database.rules.json`, then from this folder:

```powershell
npx firebase-tools deploy --only database --project physio-866fb
```

## Before going live with real patients

Login is by phone number with no OTP and no Firebase Authentication, so the rules cannot tell one patient from another
or from the doctor: anyone who has the web config could read every booking. The rules check the shape of every write,
block deletes and close everything outside these three tables. For real patient data, add **Firebase Authentication
(Phone sign-in with OTP)** and change the rules so a patient reads only their own bookings and only the doctor's account
can change the schedule or answer requests.
