# Session Log — 2026-11-04

The session in order, so the reasoning behind each step can be followed later.

1. **Setup.** Pulled `main` into `raghav-codez-2.0`. The branches had diverged,
   so this was a merge with no conflicts. Ran `npm install`, regenerated Prisma
   and launched with `./start.sh`.

2. **Max-level test account.** Created `tester@fincraft.dev` (financeLevel 8,
   all objectives, all quizzes, plenty of cash and gems).

3. **Brief: "jobs are static; make them dynamic, interactive and realistic".**
   - **Audit:** 3 identical tap games, no payout (a bug), no server validation,
     no link to the curriculum.
   - **First proposal:** 9 job ideas plus systems (tiers, shifts, reputation,
     events, tax, pay types) and a build plan.

4. **New requirement: age 12+, gradual complexity, simple final jobs.**
   - Reworked into a complexity ladder that adds one new rule per level, tied
     to each level's curriculum topic.
   - Proposed 5 jobs that each grow across levels.

5. **New requirement: incremental jobs, several ideas per level.**
   - Gave 4 ideas per level for L0–L7 (32 in total). L7 used the same
     "a mix of jobs, still 3 picks" rule.

6. **User picks** (see D1 in 01-direction-and-decisions.md):
   - Chosen: L0 A+C, L1 Delivery+Tutor, L2 A+B, L3 A+B, L4 B+D, and L5 Drop
     Shipping (the user's own idea) + A + B.
   - L6 and L7 on hold.
   - Plus: "put it all in a phone app; you only see unlocked employers".

7. **Built v1.**
   - Shared engine (13 jobs), `JobRun` schema, `/api/jobs` routes, Gigs app and
     12 screen games. The Job Center building opens Gigs.
   - **Bug found:** Mongo's unset vs null behaviour broke every submit; fixed
     with an explicit null.
   - Fuzzed and tested on the live API.

8. **L0 edit.**
   - "Dog walker: really walk the dog (pickup, random drop-off, set distance).
     Café job: go to the Café, full-screen game."
   - **Asked:** which "café job"? The user chose to move Cashier to the Café.
   - **Asked:** how the dog walk should pay. The user chose distance pay with an
     on-time cash bonus instead of a medal.
   - **Built:** the in-city system (store, singleton, `JobWorld`, beacon, dog
     mesh, odometer, dog-pace speed cap, compass marker), the full-screen
     on-site shift and the server "too fast" guard.

9. **"The HUD is poorly implemented; it must be visible and never hidden at
   the edges."**
   - Rebuilt as a docked bottom panel plus pins clamped to a safe area, with
     arrows on the side facing the target.
   - Arrows worked out from screen projection, so they are camera-correct.
   - Removed the compass job pill and reverted the compass file.

10. **"Move on to L1 and give me access."**
    - Created `tester-l1@fincraft.dev` and left personal accounts untouched.
    - **Asked:** Delivery became a real city delivery (all stops visible, any
      order, from the Depot, foot or car). Tutor became "go to the School,
      full screen".
    - **Built:** several targets at once, the beacon pool, parcel stack,
      `delivering` phase, Depot start-on-arrival and route re-picking (shortest
      route at least 50 m, or 70 m for Express).
    - **Delivery guard:** submissions faster than a car could drive the route
      are rejected.
    - Express (L2) moved into the city with the same mechanics.
    - City jobs never resume a stale clock.

11. **Docs.** Wrote this folder (`docs/jobs-refactor/`).
12. **Shared.** Un-ignored `docs/jobs-refactor/`, created the `side-gigs` branch and pushed everything.

# Session Log — 2026-11-06

1. **Local setup.** `mongod` was down and `packages/shared/dist` had no `jobs.js`,
   so both were fixed before `./start.sh`. Test accounts for each level were made.

2. **Café Counter removed, then restored.** The user called it not interactive
   enough and not really about finance. Removing it and moving every later job
   up a slot gave L2 Express + Gig Board, L3 Bike + Property, L4 Photographer +
   Drop Shipping, L5 Café Manager + Market Vendor. Later reverted, so the catalogue
   stands as in 02-job-catalogue.md. **The complaint about Café Counter is still
   open.**

3. **Gig Board redesign, then reverted.** Four ideas were offered: lock-in
   contract, calendar planner, real week in the city, contract plus city. The
   user picked a real week in the city, booked on the phone. It worked at API
   level but was never played, and was reverted with the cascade on request. The
   code was not kept in the repo. Problems found while building it:
   - gig prices on the board add up to about 129.00, while pay is 45.00 × tier;
   - a week under 30% pays nothing even though the notes say "You earned 14";
   - standing in the work ring is plain waiting.

4. **HUD rework, not job work.** One bottom menu, objectives button on the left,
   Tasks and Map deleted, locked menu buttons hidden, `C` for a cursor in
   free-look. See CLAUDE.md. Tasks went because jobs open from the phone, and the
   Job Center building still opens them too.

5. **Line-up decided.** After the reverts, the user set a limit of 12 jobs, kept L0
   and L1, and approved the plan's line-up: Café Counter dropped, Gig Board to L2,
   Café Manager to L6, Drop-Shipping to L7. These moves are built. Bike Mechanic
   and Market Vendor will get new buildings.

6. **Free-look.** The browser's pointer-lock banner cannot be hidden. Versions
   without pointer lock were tried and rejected, because the mouse stops at the
   window edge. Real pointer lock stays, banner included. Escape frees the cursor
   and a click on the city resumes.

7. **Dead code trimmed** before staging: unreachable pages and overlays, unused
   exports across all packages, Redis, and unused `.obj` models.

8. **Walking 25% slower** (9.4 to 7.05). Delivery allowances grew with it: Delivery
   38–52 s, Express 25–30 s. Dog pace stayed at 5.

# Session Log — 2026-11-10

1. **Brief: "implement the rest of the levels, immersive like L0 and L1, in the
   phone app, make no mistake."** The team's 07-refactor-plan.md was the spec.
   Its designs were built as written, with concrete numbers chosen during the
   build.
2. **Shared work first.**
   - The engine split into `jobs-core.ts`, `jobs.ts` and `jobs-advanced.ts`.
   - `stepJobRound` plus `POST /runs/:id/step`, `progress`/`steps` on `JobRun`,
     `POST /runs/:id/abandon`, and pay that follows `earned`.
   - The real maths is passed in (`JobMath`) because shared cannot import
     simulation.
3. **Seven jobs built:** Express contracts, Gig Board (phone, then city, with a
   forecast and offer), Bike Mechanic (a real loan), Property (door to door,
   then a statement), Photographer (a timing shutter, then slab maths), Market
   (odds and capital gains), Café Manager (SIP) and Drop-Shipping (shock and
   rebalance).
4. **Two buildings:** the warehouse plot became the Bike Workshop and an office
   plot became the Sunday Market.
5. **Strategy tests found two real design problems, both fixed:**
   - **Café, fixed amount vs "just what you need":** buying a fixed amount ran
     out in dear months and paid the mark-up, so it lost to buying exactly what
     was needed. The fix: a 15 kg buffer, 25 kg storage, 0.5% fund interest,
     and comparing against "buy just what you need". Steady buying now beats
     timing, and the lesson text matches.
   - **Bike, basic kit:** "always basic" earned Gold 56% of the time. Brake jobs
     in brake-heavy areas went from 55% to 65%; fixed rules now earn 50–53%,
     and following the hint 80%.
6. **Checks.**
   - Every job was played end to end over the live API.
   - Type checks, the build and tests all pass.
   - Not yet played in a browser.
