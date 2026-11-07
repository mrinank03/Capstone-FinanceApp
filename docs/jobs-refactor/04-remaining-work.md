# Remaining Work

## Main focus: make L2 onward interactive, and make them teach their level

The plan, the 12-job line-up and the order of work are in
[07-refactor-plan.md](07-refactor-plan.md). L0 and L1 are good and stay as they are.

The assessment below was made before the line-up changed, so it shows each job at
its old level. Gig Board is now L2, Café Manager L6 and Drop-Shipping L7. All 7
jobs are built and scored
correctly, but they are one-screen forms on the phone. Most are solved by reading
the screen, and most teach a general idea rather than what their level is about.
Each one needs two questions answered:

1. **Is it interactive?** The player should make decisions with consequences, not
   fill in a form.
2. **Does it teach this level?** The level's concept should be the mechanic itself.
   A sentence in the `lesson` text does not count.

### State of the jobs (assessed 2026-11-06)

"Trivial strategy" is the best no-thought rule found, run over 3000 seeds.
Tier cut-offs are Gold ≥ 90%, Silver ≥ 60%, Bronze ≥ 30%.

| Lvl | Level is about | Job | How it plays | Trivial strategy | Teaches the level? |
|---|---|---|---|---|---|
| L3 | Loans, EMIs, affordability | Weekly Gig Board | Tick gigs against an hours limit | Highest pay that fits: 90% Gold | **Weak.** Overcommitting echoes affordability, but nothing is repaid over time. Due days change nothing unless overbooked |
| L3 | | Bike Mechanic | Pick a kit, match symptoms to fixes | Pro only if brakes are needed: 100% Gold | **Partly.** The real decision is fee vs earnings, but a flat rental is not a loan: no interest, tenure or EMI |
| L4 | Tax slabs, rental income | Property Assistant | 3 multiple-choice sums | None, but it is arithmetic only | **Partly.** Rent is not profit fits. Tax on rent is in the lesson text and never calculated |
| L4 | | Event Photographer | Tick photos by caption | Skip captions saying blurry, dark etc.: 100% Gold | **No.** No tax at all, and the camera fee is paid whatever the player does, so it drives no decision |
| L5 | Index funds, commodities, capital gains | Drop-Shipping Store | Pick 2 of 5 products | Best unit margin: 75% Gold. Formula on screen: 100% | **No.** Teaches margins, not investing |
| L5 | | Café Manager | Pick 1 of 3 cup prices, 3 times | Always 5.00: 67% average | **Contradicts itself.** The lesson says the highest price is not the best, but 5.00 is right on about 2 days in 3 and 3.00 almost never |
| L5 | | Market Vendor | Pick 1 of 3 fruits, 3 times | Pick the good headline: 100% Gold | **Misleading.** Commodity prices do move, but here news guarantees the result, so there is no risk at all |

Across all 7:

- **Weakest:** Event Photographer, Market Vendor, Drop-Shipping Store.
- **Best base to build on:** Bike Mechanic and Property Assistant, since each
  has a real link to its level.
- **Bug-level problem:** Café Manager's numbers disprove its own lesson. Fix this
  whatever else changes.
- **Common gap:** no job at L3–L5 has uncertainty or carries a result from one
  decision to the next. Those are the ideas these levels are about.

### Definition of done for each job

- It takes more than one screen of ticking, and a choice early on affects what
  happens later.
- No simple rule earns mostly Gold. Re-run the strategy check above after changes.
- The level's concept is calculated in the game, for example real interest on
  borrowed money at L3 or tax on rent at L4.
- The lesson text describes what the player just did and matches the numbers.

## Next up (in the agreed order)

The pattern so far is to go level by level, move each job into the city where
it fits, then play-test.

1. **Play-test L0 and L1 in the browser.** Nothing in the 3D or HUD layer has
   been checked visually yet: beacons, pins at edges, the dog, the parcel stack,
   the full-screen views. Use `tester-l1@fincraft.dev`.
2. **L2 pass.** Refactor Express Courier and Weekly Gig Board, see
   07-refactor-plan.md.
3. **L3 to L7 pass.** Redesign one job at a time, offering ideas first. Modes are
   set in 07-refactor-plan.md, which replaces the older candidates here:

   | Job | Possible move |
   |---|---|
   | Bike Mechanic | New workshop building |
   | Property Assistant | Visit the tenants' houses |
   | Event Photographer | Go to an event location |
   | Market Vendor | New market building |
   | Café Manager | The Café |
   | Gig Board | Phone to book, then City |
   | Drop Shipping | Stays on the phone, since it is an online store |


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
- **Express on foot is a squeeze by design** (25–30 s for 70–96 m). Check in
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
  `@fincraft/shared`. `PLAYER_WALK_SPEED = 7.05` in `JobWorld.tsx` must match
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

- Should job pay stay a side income (about 20–25% of salary at L0), or grow?
- Is 5 shifts per in-game month (about 5 real minutes online) the right pace?
