# Refactor Plan

Status: **built on 2026-11-10.** The user asked for all remaining levels to be
implemented, so the designs below were built as written, with the concrete
numbers in 02-job-catalogue.md. Shared work steps 2 (step route, pay follows
result, tests, two buildings) are done. What is left is play-testing in the
browser (see 04-remaining-work.md).

## Limits

- **12 jobs at most**, across all levels.
- **L0 and L1 stay as they are.** Cashier, Dog Walker, Delivery Runner and Tutor
  are done, so only their play-test remains.
- **Everything from L2 up gets refactored**, which leaves 8 job slots for L2–L7.

## Why this line-up

13 jobs are built. Dropping Café Counter gives exactly 12, so no new job is needed.
The user already called it not interactive enough and not really about finance.

L6 and L7 have no jobs today, and L5 has three that do not match it. So jobs move
to the level whose concept they can actually carry. Three jobs change level.

## The 12 jobs

| Lvl | Level is about | Job | Mode | The player learns | Change |
|---|---|---|---|---|---|
| L0 | Income, tax | Café Cashier | Location: Café | Gross vs net pay | Keep |
| L0 | | Dog Walker | City | Different ways of being paid | Keep |
| L1 | Savings | Delivery Runner | Location: Depot, then City | Plan first, earn more for the same work | Keep |
| L1 | | Maths Tutor | Location: School | Skills are income | Keep |
| L2 | Fixed deposits | Express Courier | Location: Depot, then City | Longer commitment, higher rate | Refactor |
| L2 | | Weekly Gig Board | Phone to book, then City | Locking in pays more, and breaking it costs | Refactor, from L3 |
| L3 | Loans, EMIs | Bike Mechanic | Location: new workshop building | What borrowing costs, and whether earnings cover the EMI | Refactor |
| L4 | Tax, rental income | Property Assistant | City, then Phone | Rent is not profit, and tax comes off what is left | Refactor |
| L4 | | Event Photographer | City | Taxable income, and how extra income hits a higher slab | Refactor |
| L5 | Investing basics, commodities | Market Vendor | Location: new market building | Prices are uncertain, and news shifts odds rather than results | Refactor |
| L6 | SIP, compounding | Café Manager | Location: Café | Buying steadily beats guessing the best moment | Refactor, from L5 |
| L7 | Diversification | Drop-Shipping Store | Phone | Spreading risk, and rebalancing after a shock | Refactor, from L5 |

Removed: **Café Counter**.

Only Drop-Shipping stays fully on the phone, because it is an online store.

## How each job changes

### L2 Express Courier
Before leaving the Depot, pick a contract from three: longer clock and lower pay,
or tighter clock and higher pay. Quitting mid-run costs a penalty. This is rate,
tenure and premature withdrawal in delivery form.

### L2 Weekly Gig Board
Book on the phone, work the gigs at city stops on a live week clock, as in the
2026-11-06 trial. Add the FD idea: take flexible gigs paid as you go, or sign a
week contract with a bonus at the end. A surprise mid-week tempts the player to
break it for a penalty.

Fix what the trial exposed: pay must be what the board shows, and each gig needs
something to do beyond standing in a ring.

### L3 Bike Mechanic
Take a loan to equip the shop, choosing amount and tenure from real offers. Run
several weeks of repairs while an EMI leaves each week. A short tenure costs less
in total but squeezes each week. A missed EMI adds a fee.

The screen shows total repaid against amount borrowed. Interest and EMI use the
real calculation from `packages/simulation`.

### L4 Property Assistant
Walk to tenants' houses in the city and collect rent: one pays short, one flat is
empty, one has a repair. Then work out the owner's statement on the phone. Tax on
the rental income is calculated using the real slabs.

### L4 Event Photographer
Take shots at city locations, then choose what to deliver. Captions stop giving
the answer away. Then decide whether to take an extra booking: it adds income but
crosses into a higher slab, so the player sees marginal vs effective rate. Camera
rental becomes a deductible expense, so it finally affects a decision.

### L5 Market Vendor
Buy commodities across several days. News shifts the odds, and the result is only
revealed after the player commits. Choices are to go all-in or spread, and to sell
or hold. Selling at a profit carries capital gains tax.

### L6 Café Manager
Stock the café over several months of moving prices, either with a fixed amount
each month or by waiting to guess the low. Steady buying averages the cost, and
the running total shows compounding. The contradiction in the current numbers
goes away with the redesign.

### L7 Drop-Shipping Store
Run a store with several product lines. A supplier or demand shock hits one. A
concentrated store takes the full hit and a spread one survives. Afterwards the
player rebalances the mix. This keeps the job the user proposed, at the level it
fits best.

## Shared work

These come first because several jobs depend on them.

1. **Step-by-step rounds.** Today the whole round is sent at the start and scored
   once at the end. Uncertainty needs results held back, or the client would
   already have them, which breaks "the client never decides an outcome". Add a
   `POST /api/jobs/runs/:runId/step` route and a saved progress field on `JobRun`.
   The server reveals each result only after the player commits.
2. **Pay follows the result.** A job should pay what the screen says was earned,
   capped per level, not a flat base times tier.
3. **Tests.** Add `packages/shared/src/__tests__/jobs.test.ts`. Turn the 2026-11-06
   strategy check into a test: no simple rule may earn mostly Gold.

## Order of work

| Step | Work | Done when |
|---|---|---|
| 1 | Play-test L0 and L1 | Known issues fixed, and those jobs frozen |
| 2 | Shared work and the two new buildings. Café Counter removal and level moves are done | Types pass, tests run |
| 3 | L2: Express, Gig Board | Both played in the browser |
| 4 | L3: Bike Mechanic | Played, EMI matches the Loans panel |
| 5 | L4: Property, Photographer | Played, tax matches the Tax app |
| 6 | L5: Market Vendor | Played |
| 7 | L6 and L7: Café Manager, Drop-Shipping | Played |

Each job follows the same loop: offer ideas, user picks, build, check it against
the definition of done in 04-remaining-work.md, then the user play-tests it.

## Risks

- **Too long a shift.** Shifts run a few minutes at most, and a month is 5 real
  minutes with 5 shifts. Multi-week jobs must play as short rounds.
- **L3 has one job.** It is the heaviest level, so Bike Mechanic has to cover
  it alone. If that feels thin, L4 could give up a slot.
- **Tax on job pay.** Jobs use a flat 10%, separate from the slabs. L4 jobs show
  slabs inside the round only, unless this is unified.
- **Buildings.** Two new buildings mean finding free plots on the city grid, adding
  to `BUILDING_CONFIG`, and keeping roads and collision intact.

## Decisions needed

1. Should job pay stay flat-taxed, or use the real slabs from L4 on?
