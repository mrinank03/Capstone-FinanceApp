# Job Catalogue

Source of truth: `JOBS` in `packages/shared/src/jobs.ts`. Amounts are in coins,
where 100 coins = 1.00 on screen. "Up to" is the gross pay for a perfect shift.

These are the 12 jobs as built, at their final levels. L2–L7 still play the old
way until they are refactored, see 07-refactor-plan.md, so some lessons do not
match their level yet.

Where a job is played:
- **Phone:** played inside the Gigs app.
- **Location:** walk to a building, then the game opens full screen.
- **City:** played in the 3D city with beacons, pins and the job panel.

## Level 0 — one action, no pressure

### 🧾 Café Cashier — Bean There Café · Location (Café) · up to 15.00
- **Play:** 5 customers each buy one café item (latte, muffin, sandwich and so
  on) and pay with a 5, 10 or 20 note. Tap coins and notes to build the change,
  then hand it over.
- **Scoring:** exact change per customer, out of 5.
- **Lesson:** gross vs net, since tax comes off every shift.

### 🐕 Dog Walker — Paws & Co. · City · up to about 23.40 with bonus
- **Play:**
  1. The phone closes and a beam and pin mark the pickup, one of 12 city spots.
  2. Reach it **on foot**. In a car, the panel says to press F.
  3. The dog follows on its lead, and the player slows to dog pace (3.5 m/s
     against the normal 5).
  4. Walk 60–120 m anywhere; the odometer counts on foot only.
  5. The drop-off then appears. Reaching it opens the payslip.
- **Pay:** **15 coins per metre** of the required distance, plus a **30% on-time
  bonus** if finished within the allowance (60 s + 2 × walking time). No medal.
- **Lesson:** different pay structures (per task, per distance, per hour).

## Level 1 — a timer

### 📦 Delivery Runner — QuickDrop · Location (Depot), then City · up to 25.00
- **Play:**
  1. Walk to the Depot. The shift and clock start there.
  2. 3 addresses appear at once, each with its own beam and pin.
  3. A parcel stack rides on the player's head.
  4. Deliver in **any order**, on foot or by car (within 3 m counts).
- **Scoring:** shortest possible route ÷ your route. Distance is measured on the
  road grid (Manhattan).
- **Clock:** allowance 38–52 s. Late means half pay. Finishing within 60% of the
  allowance adds a 20% speed tip.
- **Routes:** the generator re-picks until the shortest route is at least 50 m.
- **Lesson:** working smarter beats working longer.

### 📚 Maths Tutor — BrightMinds Tutoring · Location (School) · up to 25.00
- **Play:** 5 students, shown as chat bubbles, ask money-maths questions:
  totals, discounts, splitting a bill, saving, interest, change, hourly pay.
  Each has 4 options and the session has a 60 s timer.
- **Scoring:** correct answers out of 5. Finishing in under half the time adds a
  speed tip.
- **Lesson:** skills are income.

## Level 2 — commitments (FD logic)

L2 and up are **step-based**: the server reveals each outcome only after the
player commits, and **pay follows what the shift earned**, capped at "up to".

### 🚀 Express Courier — QuickDrop Express · Location (Depot), then City · up to 56.00
- **Play:** at the Depot, sign one of three contracts for 4 parcels:

  | Contract | Clock | Pay |
  |---|---|---|
  | Relaxed | 20 s + 2.6 × walking time | 30.00 |
  | Standard | 12 s + 1.8 × walking time | 42.00 |
  | Rush | 6 s + 1.2 × walking time (easier by car) | 56.00 |

  The clock starts at signing. Then deliver in any order, as in Delivery Runner.
- **Late:** only the plain rate of 25.00.
- **Quit after signing:** a 6.00 penalty (premature withdrawal).
- **Lesson:** longer commitment, higher rate; breaking it costs.

### 📋 Weekly Gig Board — GigHub · Phone to book, then City · up to 60.00
- **Book on the phone.** 3 gigs (Mon/Wed/Fri, 10.00–15.00 each) at city spots,
  plus a forecast: quiet or busy, right 4 times in 5.
- **Choose a plan:**
  - Flexible: paid gig by gig.
  - Week contract: +30% bonus if all three are done; −30% of the week's value
    if broken.
- **Work it in the city.** Each gig is a short tap task (scrub spots, rake
  leaves, post flyers…). Gigs come one day at a time.
- **The surprise.** After Wednesday a last-minute Friday gig is offered:
  - in a busy week it is worth 50–100% of the week;
  - in a quiet week, 0–12%.
  Taking it under a contract breaks the contract.
- **Strategy check (2,000 seeds):**

  | Rule | Gold |
  |---|---|
  | Always flexible + take | 53% |
  | Always contract | 47% |
  | Contract, always break | 0% |
  | Follow the forecast | 80% |

### 🚲 Bike Mechanic — Spoke & Chain · Location (Bike Workshop) · up to 65.00
- **The loan.** Pick a kit and a tenure; offers are at 30% a year, EMI from the
  real `calculateEMI`:

  | Kit | Borrow | Fixes | Tenures |
  |---|---|---|---|
  | Basic | 30.00 | tyres and chains | 2 or 4 months |
  | Pro | 60.00 | also brakes | 2 or 4 months |

  A hint from last season ("lots of brake jobs" or "mostly punctures") is right
  4 times in 5.
- **Each month,** 4 in all:
  - 3 bikes arrive, revealed only after the previous month closes;
  - each correct fix pays 8.00, and you can turn away a bike you can't fix;
  - the EMI is then taken from takings;
  - a missed EMI adds a 3.00 fee and the shortfall carries over.
- **At the end,** debt the shop can't clear is charged to the player as a
  penalty.
- **Strategy check (perfect fixes, 2,000 seeds):**

  | Fixed loan choice | Gold |
  |---|---|
  | Basic, 2 months | 51% |
  | Basic, 4 months | 53% |
  | Pro, 2 months | 0% (the EMI squeezes every month) |
  | Pro, 4 months | 50% |
  | Follow the hint | 80% |

## Level 4 — tax and rental income

### 🏠 Property Assistant — CityNest Lettings · City, then statement · up to 60.00
- **Play:**
  1. Visit 3 tenants at houses around the city, in any order. One pays short,
     one flat is empty, and one pays in full but needs a repair, paid from the
     rent.
  2. Write the owner's statement: rent collected; what the owner keeps after
     the repair and the 10% agency fee; and the extra income tax a year of this
     rent adds.
- **The tax question** uses the owner's salary, 70% of the rent as taxable
  (`RENTAL_TAXABLE_SHARE`), and the real `computeIncomeTax`. The payslip notes
  show the marginal band and how the effective rate moves.
- **Pay:** 10.00 per visit, plus the agency fee for each correct line.
- **Too-fast floor:** 15 s.

### 📸 Event Photographer — SnapStudio Events · City · up to 60.00
- **Shoot.** 3 events at city spots, 3 shots each. The subject sways side to
  side and you press the shutter when it is centred. The server scores
  sharpness from the tap times (1 − |sin|) on the same curve the client draws.
  It refuses a shot claimed later than the time that has passed.
- **Deliver.** Pick which shots to send: +5.00 for each sharp one (≥ 80%), −4.00
  for each blurry one.
- **The extra booking.**
  - Your year's income sits just under the 7,000.00 slab line.
  - The booking pays 20–35, minus a deductible camera rental of 8–40.
  - Answer the extra tax correctly (+3.00), then take the booking or turn it
    down. It is worth taking only if pay > rental.
- **Lesson:** a higher slab taxes only the part above the line, and expenses
  come off first.

## Level 5 — odds, not certainties

### 🥭 Market Vendor — Sunday Market · Location (Sunday Market) · up to 80.00
- **Play:** 3 days, 3 commodities, a 300.00 budget.
  - **Morning:** read the headlines and buy whole crates, spreading or going
    all-in.
  - **Evening:** the price is revealed. Sell each holding or hold it.
  - The last evening sells everything.
- **Odds** (shown on screen):

  | News | Chance of a rise | Rise | Otherwise |
  |---|---|---|---|
  | Good | 65% | +12% | −10% |
  | None | 50% | +8% | −7% |
  | Bad | 35% | +6% | −12% |

- **Tax:** each profitable sale pays 15% capital gains tax, via the real
  `computeCapitalGains`.
- **Medal:** relative to a 36.00 target profit; pay = the profit.

## Level 6 — buying steadily (SIP)

### ☕ Café Manager — Bean There Café · Location (Café) · up to 50.00
- **Play:** 6 months, prices revealed month by month. The café uses 10 kg a
  month. 50.00 goes into a bean fund each month, earning 0.5% a month,
  compounding. Each month, choose:
  - Fixed amount (50.00, the SIP);
  - Just what we need;
  - Wait for a dip;
  - Stock up (100.00; the store room holds 25 kg).
  Running out means buying at +50%.
- **Pay:** a 35.00 base plus what you saved against "buy just what you need"
  (or minus what you lost).
- **Strategy check:** steady buying (fixed amount or just-what-you-need) beats
  waiting and dip-chasing on average. Waiting and stocking up never earn mostly
  Gold. The fixed amount always buys the most kilos in the cheapest month.
- **Honest note:** fixed amount and just-what-you-need come out about even.
  The lesson text says "steady beats timing", which is what the numbers
  support. (The old "highest price is wrong" contradiction is gone.)

## Level 7 — spreading risk

### 🛍️ Drop-Shipping Store — ShipIt Online · Phone · up to 90.00
- **Play:** split 12 listing slots across 4 product lines. Each line has a
  margin of 3.00–9.00 and sells 3–6 a week. Every listed unit costs 1.50.
- **The shock.** After week 1, a supplier strike, shipping delay or viral bad
  review cuts one line to 1 sale. Half of all shocks hit the 🔥 trending line.
  The news then says honestly whether it continues; it does 60% of the time.
- **Week 2:** rebalance.
- **Strategy check:**

  | Rule | Gold |
  |---|---|
  | All-in on the trending line | under 10% |
  | Fill by margin, never rebalance | under 60% |
  | Fill by margin, rebalance on the news | earns more |

## City spots (for every city job)

Defined as `CITY_SPOTS` in `jobs.ts`. These are grid tiles on the road network,
including the city margin, and every one was checked with `isRoad` and
`isWalkable`.

| Spots | | | |
|---|---|---|---|
| your_house (40,19) | cafe (47,19) | office_plaza (19,25) | hospital (12,31) |
| warehouse (19,37) | maple (40,37) | oak (47,37) | depot (12,37) |
| pine (12,43) | school (19,43) | cedar (26,43) | birch (33,43) |

Location buildings come from `BUILDING_CONFIG` in `game3d/config.ts`: `cafe`,
`school` and `depot`, all decorative buildings. Arrival radius is the plot
half-size + 2.
