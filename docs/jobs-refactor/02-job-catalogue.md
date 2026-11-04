# Job Catalogue

Source of truth: `JOBS` in `packages/shared/src/jobs.ts`. Amounts are in coins,
where 100 coins = 1.00 on screen. "Up to" is the gross pay for a perfect shift.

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
  3. The dog follows on its lead, and the player slows to dog pace (5 m/s
     against the normal 9.4).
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
- **Clock:** allowance 34–44 s. Late means half pay. Finishing within 60% of the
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

## Level 2 — now vs later

### ☕ Café Counter — Bean There Café · Location (Café) · up to 35.00
- **Play:** 4 orders of 2 items each. Build the order, then choose "serve now"
  or "make it fresh". A customer in a hurry should be served now.
- **Scoring:** 1 point for the right items and 1 for the right choice, out of 8.
- **Lesson:** waiting pays more only when you can afford to wait, the same as an
  FD.

### 🚀 Express Courier — QuickDrop Express · Location (Depot), then City · up to 42.00
- **Play:** the same as Delivery Runner, but **4 parcels** and a tighter clock
  (21–25 s). The shortest route is always at least 70 m, so it is hard on foot
  and easier by car.
- **Late:** paid the *standard* delivery rate instead of express.
- **Lesson:** bigger rewards come with bigger commitments.

## Level 3 — plan ahead, borrow to earn

### 📋 Weekly Gig Board — GigHub · Phone · up to 45.00
- **Play:** 4 gigs, each with hours, pay and a due day, against 8, 10 or
  12 hours this week. Pick which to take.
- **Overbooking:** gigs are worked in due-day order. Any gig that no longer fits
  is missed, earns nothing and carries a 10.00 late fee.
- **Scoring:** your earnings ÷ the best feasible earnings.
- **Lesson:** do not overcommit; the same applies to EMIs.

### 🚲 Bike Mechanic — Spoke & Chain · Phone · up to 45.00
- **Play:** see 3 bikes and their symptoms, then rent a kit. Basic costs 10.00
  and cannot fix brakes. Pro costs 20.00. Then pick a fix per bike.
- **Scoring:** net (15.00 per correct fix − kit fee) ÷ the best possible net.
- **Lesson:** borrowing to earn works only if earnings beat the cost.

## Level 4 — costs of doing business

### 🏠 Property Assistant — CityNest Lettings · Phone · up to 60.00
- **Play:** read a rent sheet (3 tenants, one paid half, plus one repair).
  Answer 3 questions: rent collected, the 10% agency fee, and what the owner
  keeps.
- **Lesson:** rent is not profit.

### 📸 Event Photographer — SnapStudio Events · Phone · up to 60.00
- **Play:** 8 photos with captions. Send only the good ones.
- **Pay:** +12.00 per good photo, −8.00 per bad one, −20.00 camera rental.
- **Lesson:** profit = earnings − costs. The rental is paid regardless.

## Level 5 — prices that move

### 🛍️ Drop-Shipping Store — ShipIt Online · Phone · up to 80.00
- **Play:** 5 products, each with a price, today's supplier cost (with its %
  change), shipping and expected sales. List the best 2.
- **Profit per product:** (price − cost − shipping) × sales.
- **Lesson:** a high price is not a high profit.

### 🥛 Café Manager — Bean There Café · Phone · up to 80.00
- **Play:** 3 days. Each day the milk cost moves. Pick the cup price (3.00, 4.00
  or 5.00), where each price comes with a customer count.
- **Scoring:** best-profit days out of 3.
- **Lesson:** the best price earns the most in total, not the highest one.

### 🥭 Market Vendor — Sunday Market · Phone · up to 80.00
- **Play:** 3 days. Spend a 60.00 budget on one of 3 fruits. A headline moves the
  evening price: good ≈ +60%, none ≈ +20%, bad ≈ −20%.
- **Scoring:** your profit ÷ the best possible profit.
- **Lesson:** read the news and do the arithmetic.

## Level 6 and 7 — on hold

The user chose to hold these. The ideas offered (see the session log):

- **L6:** Gig Board regular client, Tutor subscriptions, Laundry plan, Pet care
  plan.
- **L7:** Weekly Planner (mix of 3), Small Shop Owner, Freelancer Portfolio,
  Weekend Fair.

## City spots (for the dog walk and deliveries)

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
