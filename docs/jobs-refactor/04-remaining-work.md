# Remaining Work

## Next up (in the agreed order)

The pattern so far is to go level by level, move each job into the city where
it fits, then play-test.

1. **Play-test L0 and L1 in the browser.** Nothing in the 3D or HUD layer has
   been checked visually yet: beacons, pins at edges, the dog, the parcel stack,
   the full-screen views. Use `tester-l1@fincraft.dev`.
2. **L2 pass.**
   - Café Counter is already a location job (Café).
   - Express Courier is already a city job (Depot).
   - Decide whether either needs more, for example a visible queue of customers
     at the Café.
3. **L3 to L5 pass.** These are still phone-only. For each, ask the user whether
   it should move to a building or into the city. Candidates:

   | Job | Possible move |
   |---|---|
   | Bike Mechanic | A repair shop location |
   | Property Assistant | Visit the tenants' houses |
   | Event Photographer | Go to an event location |
   | Market Vendor | A market stall location |
   | Café Manager | The Café again |
   | Gig Board | Probably stays on the phone, since it is a planner |
   | Drop Shipping | Probably stays on the phone, since it is an online store |

4. **L6 and L7.** On hold. Pick from the parked ideas in 02-job-catalogue.md
   when the user is ready.

## Not built yet (from the plans)

- **Reputation / stars per job:** gold runs would build reputation, which
  unlocks slightly harder and better-paid rounds within a level. Planned, not
  built. Only `bestTier` is tracked.
- **"Send 20% to savings" on the payslip:** the L1 idea, one tap from the
  payslip. Not built.
- **Random mid-job events:** rain slows a delivery, rush hour and so on. Not
  built.
- **Tax-slab display on the payslip at L4:** planned; the payslip shows the flat
  10% today.

## Known limitations and gaps

- **City progress is client-reported.** Arrival at a building, the dog odometer
  and the delivery order are trusted, bounded only by time floors. A determined
  cheater could fake them.
- **Flat 10% job tax** is separate from `INCOME_TAX_SLABS` and the monthly tax
  model. It is consistent within jobs but not unified with the Tax app.
- **Delivery distance uses Manhattan distance on the road grid.** A real road
  path can be a few metres longer at corners. This only affects scoring
  fairness at the margins.
- **Express on foot is a squeeze by design** (21–25 s for 70–96 m). Check in
  play-testing that it is achievable.
- **The dog walk's on-time allowance starts at the API start**, which happens
  before the player reaches the pickup. The 60 s base allows for that; check in
  play-testing.
- **A shift is spent even when abandoned.** This is intended, but players are
  not warned beyond the button text "(uses 1 shift)" and the quit tooltip.
- **Two copies of the phone app list:** `packages/shared/src/phone.ts` and the
  mirror in `apps/web/src/components/phone/Phone.tsx`. This predates the
  refactor, but Gigs had to be added to both.
- **Constants duplicated in the web app**, because it does not import
  `@fincraft/shared`. `PLAYER_WALK_SPEED = 9.4` in `JobWorld.tsx` must match
  `WALK_SPEED` in `PlayerCharacter.tsx`, and the server's `CITY_WALK_SPEED` and
  `CITY_DRIVE_SPEED`.
- **The L0 objective `l0_visit_job` still targets `job_center`.** That still
  works, since the building opens Gigs, but the objective text ("The Job Centre
  is where your salary comes from") may need rewording.
- **No automated tests for jobs.** `apps/api` has no test files at all, so
  `npm test` fails there regardless. Generator and scorer fuzzing was done with
  throwaway scripts (see 05-working-agreement.md). A proper
  `packages/shared/src/__tests__/jobs.test.ts` is worth adding.
- **Schema change.** `JobRun` is new. Anyone pulling `side-gigs` must run
  `npm run db:generate` and `npm run db:push` (or `./start.sh`, which pushes).

## Open questions for the user

- Should L3–L5 jobs move into the city or to buildings, job by job?
- What should L6 and L7 contain when they come off hold?
- Should job pay stay a side income (about 20–25% of salary at L0), or grow?
- Is 5 shifts per in-game month (about 5 real minutes online) the right pace?
