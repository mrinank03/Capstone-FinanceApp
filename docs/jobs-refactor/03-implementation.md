# Implementation

## Architecture in one picture

```
packages/shared/src/jobs-core.ts      RNG, helpers, round/score/step types, JobMath, CITY_SPOTS
packages/shared/src/jobs.ts           JOBS definitions, L0/L1 generators + scorers, Express contracts,
                                      dispatch (generate / step / score), computeJobPay, jobMinSeconds
packages/shared/src/jobs-advanced.ts  L2–L7 step-based jobs: generate, step, score
            │                         (outcomes stay in `answer`, revealed only by a step)
            ▼
apps/api/src/routes/jobs.ts      GET list · POST start · POST step · POST submit · POST abandon
            │                    passes the real maths (@fincraft/simulation) into the engine
            ▼
apps/web  ── Gigs phone app (components/jobs/JobsApp.tsx)
          │     listing → brief → [phone shift | go to a building | city job] → payslip
          ├─ Phone / full-screen screens: JobGames.tsx (L0/L1), SteppedGames.tsx (L2+)
          ├─ Full-screen at a building: ActiveJobHUD → OnSite (Café, School, Depot, Workshop, Market)
          └─ City jobs: game3d/JobWorld.tsx + stores/activeJob.ts + ActiveJobHUD (panel, pins)
                        + CityTasks.tsx (the task at each stop, and the closing screens)
```

### Why the maths is passed in

`@fincraft/simulation` depends on `@fincraft/shared`, so shared cannot import
the real EMI, slab and capital-gains functions without a cycle. The engine
takes a `JobMath` object instead (`ctx.math`). The API passes
`calculateEMI`, `computeIncomeTax` and `computeCapitalGains` from simulation.
Jobs that need them throw if they are missing. The tests use the same
functions.

## File map

### Job engine (shared)

| File | Role |
|---|---|
| `jobs-core.ts` | Seeded RNG (mulberry32), helpers, `JobRound`/`ScoreResult` (now with `earned`, `penalty`, `late`), `JobProgress`, `StepOutcome`, `JobStepError`, `JobMath`, `JobContext`, `CITY_SPOTS` |
| `jobs.ts` | `JOBS` (with `stepped`, `location`, `inWorld`), the L0/L1 jobs, Express contracts (`stepExpress`, `scoreExpress`), `generateJobRound`, `stepJobRound`, `scoreJobRound`, `computeJobPay`, `jobMinSeconds`, `publicJob` |
| `jobs-advanced.ts` | Gig Board, Bike Mechanic (`runWorkshop`), Property, Photographer (`photoQuality`), Market, Café (`runCafe`), Drop-Shipping. Registry `ADVANCED_JOBS` |

### API

| File | Role |
|---|---|
| `apps/api/src/routes/jobs.ts` | List, start, **step**, submit, **abandon**. One `settle()` pays submit and abandon alike: income, tax, then any penalty as a `fee` (never below zero cash) |

### Web

| File | Role |
|---|---|
| `components/jobs/JobsApp.tsx` | The Gigs app. Routes each job: location → travel; dog → walk; property/photographer → city route; everything else → a phone shift (the Gig Board's booking hands over to the city itself). Exports `ShiftScreen` (gives games a `step` function) and `PayslipCard` (with penalty and "Shift quit") |
| `components/jobs/ui.tsx` | Shared UI kit: `GameProps`, buttons, cards, `Counter`, `Row`, `SlabTable`, `useStepCall` |
| `components/jobs/JobGames.tsx` | L0/L1 screens (Cashier, Tutor) and the `GAMES` registry |
| `components/jobs/SteppedGames.tsx` | `GigBookingGame`, `BikeWorkshopGame`, `MarketTradingGame`, `CafeManagerGame`, `DropshipStoreGame` |
| `components/jobs/CityTasks.tsx` | `ContractPicker` (Express), `GigTask`, `GigOffer`, `TenantVisit`, `PropertyStatement`, `PhotoShoot`, `PhotoWrapup` |
| `stores/activeJob.ts` | Phases now include `route`, `task`, `decision`, `wrapup`. Adds `route`, `routeDone`, `routeOrdered`, `activeStop`, `extra` (reveals and the wrap-up submission) and `quitting` |
| `game3d/JobWorld.tsx` | The `route` phase: ordered routes show the next stop only; unordered show all. Arriving within 3 m opens the stop's task |
| `components/hud/ActiveJobHUD.tsx` | Express contract on arrival; `RouteScreen` for tasks, decisions and wrap-ups; quit settles through `/abandon`; closing a full-screen step job part-way also settles it |
| `game3d/config.ts` | `warehouse` → **Bike Workshop** (`workshop`, sign BIKES); `office-4` → **Sunday Market** (`market`, sign MARKET, awning). Same plots, so roads and collision are unchanged |

### Tests

`packages/simulation/src/__tests__/jobs.test.ts` holds 22 tests over 400 seeds
each. They live in simulation, which has vitest and the real maths. They cover:
- no answer leaks;
- pay never above the cap;
- perfect play reaching Gold;
- refusals (out-of-order steps, steps faster than the work, double signing);
- real EMI and slab calculations;
- the "no simple rule earns mostly Gold" checks.

Simulation's `tsconfig.json` now excludes `src/__tests__`, as ai-client's does,
so tests are not built into `dist/`.

## API

All routes require authentication. `start`, `step`, `submit` and `abandon`
also require consent.

| Method | Path | Does |
|---|---|---|
| GET | `/api/jobs` | `{ shiftsPerMonth, shiftsLeft, daysUntilReset, nextUnlockLevel, jobs[] }`, unlocked jobs only, each with `stats` and `stepped` |
| POST | `/api/jobs/:id/start` | Checks level and shifts, creates a `JobRun` (seed, `progress: {}`, `steps: 0`). Resumes an open run only for untimed one-screen jobs, never for city or stepped ones |
| POST | `/api/jobs/runs/:runId/step` | Body `{ action }`. Applies one commitment and returns `{ reveal, done }`. Saved only if `steps` is unchanged (guards double-clicks and two tabs), so a race returns `STEP_CONFLICT` |
| POST | `/api/jobs/runs/:runId/submit` | Body `{ answers }`. Too-fast floor (`jobMinSeconds`), score with progress, pay |
| POST | `/api/jobs/runs/:runId/abandon` | Quit: settles as it stands. Work done is paid; broken commitments (Express contract, week contract, unpaid loan) are charged |

Error codes:
- `JOB_LOCKED`
- `NO_SHIFTS` (429)
- `RUN_DONE` (409)
- `RUN_EXPIRED` (410)
- `TOO_FAST` (400)
- `STEP_REFUSED` (400, a `JobStepError`, with a message for the player)
- `STEP_CONFLICT` (409)
- `RUN_NOT_FOUND`

### Steps and submissions, per kind

| Job | Steps (`action`) | Submit `answers` |
|---|---|---|
| Cashier | — | `{ change: number[] }` |
| Dog Walker | — | `{ walked }` |
| Delivery Runner | — | `{ order }` |
| Tutor | — | `{ picks }` |
| Express | `{type:'contract', id}`, which starts the clock (`progress.clockAt`) | `{ order }` |
| Gig Board | `{type:'plan', plan}`, `{type:'gig', id}` (in order, ≥ 2.5 s apart), `{type:'offer', accept}` | `{}` |
| Bike Mechanic | `{type:'loan', loan, tenure}`, then 4 × `{type:'month', fixes[3]}` (≥ 3 s apart) | `{}` |
| Property | — | `{ visited: string[], picks: number[3] }` |
| Photographer | `{type:'shoot', event, times[3]}` per event (times in ms; must fit the time elapsed) | `{ deliver: string[], takeBooking, taxPick }` |
| Market | `{type:'buy', buys}` then `{type:'sell', sell}`, × 3 days | `{}` |
| Café Manager | 6 × `{type:'month', choice}` | `{}` |
| Drop-Shipping | 2 × `{type:'week', alloc}` | `{}` |

## Data model

```prisma
model JobRun {
  id, userId, jobId, seed, simMonth,
  startedAt, submittedAt?,
  progress Json?,   // step jobs: what the player has committed to (server-written)
  steps    Int?,    // optimistic lock for /step
  abandoned Boolean?,
  fraction?, scoreLabel?, tier?, gross?, tax?, net?
  @@index([userId, simMonth]) @@index([userId, jobId])
}
```

**MongoDB gotcha (bug found and fixed):** an unset optional field does *not*
match a `submittedAt: null` filter. Runs are therefore created with an explicit
`submittedAt: null`. Without it, every submit failed with `RUN_DONE`. For the
same reason, `steps` and `abandoned` are optional and written explicitly.

`simMonth` = `floor(simDay / DAYS_PER_MONTH)`. Shifts used = runs started this
`simMonth`.

## Economy

L2+ jobs: **pay = what the shift earned, capped at the job's "up to"**, minus 10% tax, minus any penalty (charged as a `fee`, never taking cash below zero). The table below is for L0/L1.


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
`JobWorld` sets that to `round.walkSpeed / 5` while the dog is on the lead.
The walk speed comes from the server round, so the client and the "too fast"
check agree.

## Salary day (FIN-12-NNN, fix 8)

The Job Centre no longer opens the Gigs app. It is now where the monthly salary
is collected, and it reuses this job engine.

- **Starting:** `POST /api/jobs/:id/start` with `{ purpose: 'salary' }` creates a
  `JobRun` with `purpose: 'salary'`. Gig runs are stored with `purpose: 'gig'`.
  A salary run never resumes an open gig. It doesn't count towards
  `JOB_SHIFTS_PER_MONTH`, and it is refused (`SALARY_PAID`) once the month is paid.
- **Settling:** `settle()` hands salary runs to `settleSalary()`. That scores the
  job as usual (for the record and the XP) but pays the month's salary instead
  of gig pay: gross `monthlyIncome`, minus `monthlyTaxDeduction(monthlyIncome × 12)`.
  The month is claimed atomically through `GameState.salaryPaidMonth`. Quitting
  pays nothing, costs nothing, and the month stays open.
- **Client:** `launchJob(job, salary)` in `JobsApp.tsx` is shared by the Gigs app
  and `PaydayPanel`. A salary shift starts on site (`beginOnsite`), with no walk
  to the employer, and plays full screen. City jobs (dog walk, property,
  photographer) still head out into the city. `PayslipCard` renders
  `SalaryComplete` whenever the settled run carries `salary`.
- **Worker:** no more daily salary. The daily tax line is now only the extra tax
  rent adds on top of the salary.
