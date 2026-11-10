# Remaining Work

## Status (2026-11-10)

All 12 jobs are built. L2–L7 were rebuilt to the designs in
[07-refactor-plan.md](07-refactor-plan.md):
- they play over server steps, with outcomes revealed only after each commit;
- they pay what they earn;
- each level's concept is calculated in the game (FD-style contracts, a real
  EMI, tax on rent and the slabs, capital gains, SIP averaging, diversification).

See 02-job-catalogue.md for every job's numbers and strategy check, and
03-implementation.md for the architecture.

### Checked

- All packages type-check, `turbo build` passes, and the 22 engine tests pass.
- Live API, every new job played end to end on `tester@fincraft.dev`:
  - Express: quitting after signing charged the 6.00 penalty.
  - Gig Board: the offer appeared only after Wednesday, and a kept contract
    paid its bonus.
  - Bike: missed EMIs added fees, and unpaid debt was charged.
  - Property: a submit faster than 15 s was refused.
  - Market: sales taxed.
  - Café: six months run.
  - Drop-Shipping: the shock and news came after week 1.
  - Double steps and double submits were refused.

### Not checked yet

- **Nothing new has been played in a browser.** That covers:
  - the contract picker;
  - the gig tasks and offer;
  - tenant visits and the statement;
  - the photo shutter and delivery;
  - the workshop, market and café screens;
  - drop-shipping;
  - the route pins;
  - the two new buildings' signs.

### Next up

1. **Play-test L2–L7 in the browser** with level 2–7 test accounts, one level
   at a time, and fix what turns up.
2. **Balance after play-testing:**
   - Express Rush on foot;
   - the photographer's shutter window (sharp = centred within about ±13% of
     the sway);
   - Café pay (base 35.00);
   - Market target (36.00).
3. **The tax decision below** (flat 10% vs slabs on the payslip).

### Design notes worth knowing

- **About half by design.** Gig Board and Bike Mechanic hinge on a 50/50 hidden
  state (quiet or busy week; brake-heavy or not), so any fixed rule gets Gold
  about half the time (47–56%). Following the forecast or hint gets about 80%.
  This is the closest a fixed rule can get to "not mostly".
- **L6 rewards steadiness, honestly.** Fixed-amount and just-what-you-need
  buying come out about even. Both clearly beat waiting and dip-chasing. The
  lesson text says exactly that.
- **Players can lose money.** A broken contract or an unpaid loan charges a
  penalty, never taking cash below zero. Watch whether this feels fair to
  12-year-olds.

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
- **A shift is spent even when abandoned.** Quitting a started shift now
  settles it through `/abandon`, which pays work done and charges any broken
  commitment. The quit tooltip says so.
- **Two copies of the phone app list:** `packages/shared/src/phone.ts` and the
  mirror in `apps/web/src/components/phone/Phone.tsx`. This predates the
  refactor, but Gigs had to be added to both.
- **Constants duplicated in the web app**, because it does not import
  `@fincraft/shared`. `PLAYER_WALK_SPEED = 5` in `JobWorld.tsx` must match
  `WALK_SPEED` in `PlayerCharacter.tsx`, and the server's `CITY_WALK_SPEED` and
  `CITY_DRIVE_SPEED`.
- **The L0 objective `l0_visit_job` still targets `job_center`.** That still
  works, since the building opens Gigs, but the objective text ("The Job Centre
  is where your salary comes from") may need rewording.
- **Job tests live in simulation**
  (`packages/simulation/src/__tests__/jobs.test.ts`), not shared, because they
  need the real maths. `apps/api` still has no test files, so `npm test` fails
  there regardless.
- **Schema change.** `JobRun` gained `progress`, `steps` and `abandoned`.
  Anyone pulling must run `npm run db:generate` and `npm run db:push` (or
  `./start.sh`), then rebuild `@fincraft/shared` and `@fincraft/simulation`
  and restart the API.

## Open questions for the user

- Should job pay stay a side income (about 20–25% of salary at L0), or grow?
- Is 5 shifts per in-game month (about 5 real minutes online) the right pace?
