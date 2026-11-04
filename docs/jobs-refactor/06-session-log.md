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
