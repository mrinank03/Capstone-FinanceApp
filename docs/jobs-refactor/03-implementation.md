# Implementation

## Architecture in one picture

```
packages/shared/src/jobs.ts      Job definitions, seeded round generators, scorers, pay
            │                    (answers never leave the server)
            ▼
apps/api/src/routes/jobs.ts      GET list · POST start (spends a shift, stores seed)
            │                    POST submit (regenerate from seed, re-score, pay ledger)
            ▼
apps/web  ── Gigs phone app (components/jobs/JobsApp.tsx)
          │     listing → brief → [phone shift | go to location | city job] → payslip
          ├─ Full-screen shift at a building (components/hud/ActiveJobHUD.tsx → OnSite)
          └─ City jobs (game3d/JobWorld.tsx + stores/activeJob.ts + ActiveJobHUD panel/pins)
```

## File map

### New files

| File | Role |
|---|---|
| `packages/shared/src/jobs.ts` | `JOBS`, `jobsAt()`, `nextJobUnlockLevel()`, the seeded RNG (mulberry32), a generator and scorer per kind, `computeJobPay()`, `publicJob()`, `CITY_SPOTS`, dog and delivery constants, the `dogWalkMinSeconds()` and `deliveryMinSeconds()` guards |
| `apps/api/src/routes/jobs.ts` | The three endpoints, shift accounting, ledger writes |
| `apps/web/src/components/jobs/JobsApp.tsx` | The Gigs app. Also exports `ShiftScreen`, `PayslipCard` and `errorMessage` for reuse full screen |
| `apps/web/src/components/jobs/JobGames.tsx` | The screen games: Cashier, Tutor, Property Helper, Café, Gig Board, Bike Repair, Photographer, Dropship, Café Pricing, Market Vendor |
| `apps/web/src/stores/activeJob.ts` | A zustand store for the active city job (phase, round, delivered order), plus the `jobWorld` per-frame singleton and `CLOSE_PHONE_EVENT` |
| `apps/web/src/game3d/JobWorld.tsx` | Inside the Canvas: beacon pool (4), dog mesh, parcel stack, proximity checks, odometer, speed factor |
| `apps/web/src/components/hud/ActiveJobHUD.tsx` | The docked job panel, edge-clamped target pins, the full-screen on-site shift, the city payslip |

### Changed files

| File | Change |
|---|---|
| `packages/shared/src/index.ts` | `export * from './jobs'` |
| `packages/shared/src/phone.ts` | Adds the `jobs` app ("Gigs", L0) |
| `packages/shared/src/levels.ts` | Adds `'jobs'` to L0 `unlocksPhoneApps` |
| `packages/database/prisma/schema.prisma` | New `JobRun` model and the `User.jobRuns` relation |
| `apps/api/src/server.ts` | Mounts `/api/jobs` |
| `apps/web/src/components/phone/Phone.tsx` | Adds Gigs to the web mirror of `PHONE_APPS`. Closes on `CLOSE_PHONE_EVENT` |
| `apps/web/src/components/phone/PhoneApps.tsx` | Routes `jobs` to `JobsApp` |
| `apps/web/src/components/overlays/JobCenterOverlay.tsx` | Replaced: the building now renders `JobsApp` |
| `apps/web/src/components/GameLayout.tsx` | Mounts `<ActiveJobHUD />` |
| `apps/web/src/game3d/CityCanvas.tsx` | Mounts `<JobWorld />` |
| `apps/web/src/game3d/PlayerCharacter.tsx` | On-foot step × `jobWorld.walkSpeedFactor` (dog pace) |
| `apps/web/src/game3d/BuildingMarkerTracker.tsx` | Projects each `jobWorld.targets` entry into `jobWorld.screens` |

`BuildingCompass.tsx` was touched and then **fully reverted**. The job marker
moved out of the compass and into the HUD pins.

## API

All routes require authentication. `start` and `submit` also require consent.

| Method | Path | Does |
|---|---|---|
| GET | `/api/jobs` | Returns `{ shiftsPerMonth, shiftsLeft, daysUntilReset, nextUnlockLevel, jobs[] }`. Unlocked jobs only, each with `stats { shifts, bestTier, earned }` |
| POST | `/api/jobs/:id/start` | Checks the level and the monthly shift count, then creates a `JobRun` with a fresh seed. Returns `{ runId, job, round }` (round is public only). Resumes an open run **only** for untimed, non-city jobs |
| POST | `/api/jobs/runs/:runId/submit` | Body `{ answers }`. Checks owner, not already submitted, not expired (15 min). Runs plausibility checks, regenerates the round, scores, pays. Claims the run with `updateMany` where `submittedAt: null`, so a double submit cannot pay twice |

Errors come back as `{ success:false, error:<string>, code }`. Codes are
`JOB_LOCKED`, `NO_SHIFTS` (429), `RUN_DONE` (409), `RUN_EXPIRED` (410),
`TOO_FAST` (400) and `RUN_NOT_FOUND`.

### What a submit sends, per kind

| Kind | `answers` |
|---|---|
| cashier | `{ change: number[] }` |
| dog_walker | `{ walked: number }` (metres) |
| delivery | `{ order: number[] }` (stop indexes in delivery order) |
| tutor, property_helper, cafe_pricing, market_vendor | `{ picks: number[] }` |
| cafe | `{ orders: [{ items: string[], fresh: boolean }] }` |
| gig_board, photographer, dropship | `{ picks: string[] }` |
| bike_repair | `{ kit: string, fixes: string[] }` |

## Data model

```prisma
model JobRun {
  id, userId, jobId, seed, simMonth,
  startedAt, submittedAt?,
  fraction?, scoreLabel?, tier?, gross?, tax?, net?
  @@index([userId, simMonth]) @@index([userId, jobId])
}
```

**MongoDB gotcha (bug found and fixed):** an unset optional field does *not*
match a `submittedAt: null` filter. Runs are therefore created with an explicit
`submittedAt: null`. Without it, every submit failed with `RUN_DONE`.

`simMonth` = `floor(simDay / DAYS_PER_MONTH)`. Shifts used = runs started this
`simMonth`.

## Economy

| Item | Value |
|---|---|
| Shifts | 5 per in-game month (all jobs) |
| Tax | 10% of (gross + tip), recorded as ledger type `tax`; also increments `taxPaidThisYear` |
| Pay entry | Ledger type `income`, described as "<employer> — <title> shift" |
| Tier multipliers | Gold 1.0 · Silver 0.7 · Bronze 0.4 · None 0 |
| XP | Gold 15 · Silver 10 · Bronze 5 |
| Late (timed) | Half base pay. Express pays the standard delivery base instead |
| Speed tip | +20% of gross. Phone games: within 50% of the time limit. City jobs: within 60% of the allowance |
| Dog walk | 15 coins/m + 30% on-time bonus, no tier shown |

For scale: the L0 salary is 300.00 a month, so 5 Gold L0 shifts add about
70.00 a month. Pay rises by level, from 15.00 to 80.00 base.

## Anti-cheat

- **Answers never reach the client.** Generators return `{ round, answer }` and
  only `round` is sent. A fuzz test checked 300 seeds per job for leaks of
  hidden fields.
- **The server re-scores** from the stored seed. The client submits what the
  player picked, never a score.
- **Shifts are spent at start**, so abandoning a shift does not let a player
  re-roll for an easy round.
- **The client reports city progress** (odometer, delivery order). Two guards
  bound it:
  - `dogWalkMinSeconds`: distance ÷ (dog speed × 1.15).
  - `deliveryMinSeconds`: route length ÷ (drive speed × 1.25).
- **Known gap:** arriving at a location is client-reported, and the odometer
  could be faked within the time floor. This is acceptable for a learning game
  and noted in 04-remaining-work.md.

## The in-city system

### Phases (`stores/activeJob.ts`)

```
Location job (Café, School):  travel ──arrive──▶ onsite (full-screen shift) ──▶ clear
Depot job (Delivery, Express): travel ──arrive──▶ onsite (start API) ──▶ delivering ──all stops──▶ done (payslip)
Dog walk:                      (start API) to_pickup ──▶ walking ──distance──▶ to_dropoff ──▶ done (payslip)
```

### Per-frame singleton (`jobWorld`)

- `targets[]`, each `{ id, x, z, label, color, radius }`
- `screens{}` (normalised screen position per target)
- `distances{}` and `nearestId`
- `walked`
- `walkSpeedFactor`
- `inVehicle`

`JobWorld.tsx` writes most of this and `BuildingMarkerTracker` writes `screens`.
The HUD reads it on a rAF loop for the pins and on a 200 ms interval for the
panel. No React state changes per frame.

### HUD (rebuilt after "HUD is poorly implemented")

- **Panel:** docked bottom-centre at `bottom-[5.5rem]`, above the bottom bar,
  `min(30rem, 100vw − 1.5rem)` wide. It contains:
  - a header with the employer, step dots and quit button;
  - a camera-relative direction arrow;
  - a "Step N of M" label and the title;
  - a progress bar for the odometer or deliveries;
  - stop chips;
  - a footer with warnings or the clock.
- **Pins:** one per target, sitting on the beacon when visible. When the target
  is off screen or behind the camera, the pin slides to the edge of a safe area
  (top 150, bottom 235, left 84, right 96 px, shrinking on small screens) with
  an arrow on the side facing the target. They are never clipped.
- **Arrows** are worked out from the projected screen position, not world
  bearing, so they stay correct in the chase camera modes.

### Speed while walking the dog

`PlayerCharacter` multiplies on-foot speed by `jobWorld.walkSpeedFactor`.
`JobWorld` sets that to `round.walkSpeed / 9.4` while the dog is on the lead.
The walk speed comes from the server round, so the client and the "too fast"
check agree.
