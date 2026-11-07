# Direction and Decisions

## The problem we started from

- The Job Center (`JobCenterOverlay.tsx`) had three jobs: Delivery, Tutoring and
  Coding. All three were the same mechanic: tap a button N times before a timer
  ran out. Only the numbers differed.
- **It never paid.** The client showed "+coins" and called `refreshGameState()`,
  but no API call was made, so nothing reached the ledger.
- There was no server validation and no daily cap, and the cooldown reset when
  the panel was closed.
- It had no link to the Level 0–7 finance curriculum.

## The goal

Jobs that are **interactive, varied and realistic** (delivering, tutoring,
running a till, walking a dog) and that each teach a money idea tied to the
player's level.

## Design rules (agreed)

1. **Target age is 12+.**
2. **Complexity rises gradually by level.** Each level adds one new idea to the
   job set, never two.
3. **The final jobs must still be simple.** Even Level 5 is a handful of
   choices, short, with numbers you can do in your head.
4. **Incremental roster.** Jobs are added level by level. Earlier jobs stay
   playable, so the roster grows and nothing is swapped out.
5. **Only unlocked jobs are shown.** Locked employers are hidden entirely. A
   single line says the level at which new employers arrive.
6. **Jobs live in a phone app** ("Gigs"), where the player browses potential
   employers. The 3D Job Center building opens the same app.
7. **Where it makes sense, the job happens in the city**, not on the phone. See
   below.

## The complexity ladder

| Level | Curriculum topic | The one new idea jobs add |
|---|---|---|
| L0 | Income, job, tax | One action, no pressure. Gross vs net on every payslip. |
| L1 | Savings | A timer. |
| L2 | Fixed deposits | Now vs later (wait for more). |
| L3 | Loans, EMI | Plan ahead, borrow to earn, overcommitment. |
| L4 | Tax slabs, rent | Costs of doing business (profit = pay − costs). |
| L5 | Index funds, commodities | Prices that move. |
| L6 | SIP | Steady repeat clients vs one-offs. |
| L7 | Diversification | A mix of jobs and a random shock. |

## Decisions log

| # | Decision | Chosen | Notes |
|---|---|---|---|
| D1 | Roster per level | L0: Cashier, Dog Walker · L1: Delivery Runner, Tutor · L2: Café Counter, Express Delivery · L3: Gig Board, Bike Repair · L4: Property Helper, Event Photographer · L5: Drop Shipping, Café Pricing, Market Vendor | Picked by the user from 4 ideas per level. **L6 and L7 on hold.** |
| D2 | Where jobs live | A phone app, "Gigs" (💼, unlocked at L0) | The Job Center building opens the same app. |
| D3 | What is shown | Only unlocked employers, plus "New employers start hiring at Level N" | |
| D4 | Dog Walker | In the 3D city: pick up the dog at a random spot, walk it a set distance, drop it off at another random spot | |
| D5 | Dog Walker pay | **Cash, not medals.** Pay per metre plus an on-time cash bonus | The user rejected a Gold tier for this job. |
| D6 | "Café job" at L0 | **Cashier moves to the Café.** Walk to the Café building, then the game opens full screen. The L2 Café Counter also opens at the Café. | The original Cashier employer (Corner Mart) became Bean There Café. |
| D7 | Job HUD | Must always be visible and never clipped at screen edges | Rebuilt as a docked bottom panel plus edge-clamped pins. |
| D8 | Delivery Runner (L1) | **Real city delivery**: collect at the Depot, all stops shown, deliver in any order, timed from the Depot, foot or car | Express (L2) works the same way with 4 stops and a tighter clock. |
| D9 | Tutor (L1) | **Go to the School**, then the session opens full screen | |
| D10 | Test access | A separate L1 test account, not editing personal accounts | See 05-working-agreement.md. |
| D11 | Job line-up | **12 jobs at most.** Café Counter dropped. Gig Board moves to L2, Café Manager to L6, Drop-Shipping to L7. L0 and L1 stay as they are | Supersedes D1 for L2–L7. See 07-refactor-plan.md. |
| D12 | Bike Mechanic and Market Vendor | **Each gets a new building**, a workshop and a market | Not Factory or Warehouse. |

## Implementation choices (made during build, not asked)

- **Shifts:** 5 per in-game month across all jobs. An in-game day is about
  10 seconds online, so a per-day cap would be meaningless.
- **Tax:** a flat 10% withholding on job pay, recorded as a `tax` ledger entry.
  It teaches gross and net on every payslip.
- **Tiers:** Gold 100%, Silver 70%, Bronze 40%, None 0%, set by score fraction
  (≥0.9, ≥0.6, ≥0.3).
- **Location jobs start on arrival.** Choosing "Go to the Café" uses no shift.
  The shift, and its clock, starts only when you get there.
- **Anti-farming:** starting a shift uses it, even if abandoned. This stops
  re-rolling for an easy round.
- **The web app does not import `@fincraft/shared`.** Anything the client needs
  (walk speed, spot coordinates) comes from the server inside the round, or is
  mirrored with a comment.
