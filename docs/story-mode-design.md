# FinCraft — Story Mode, Life Stages & Market Simulator
### Design draft v2 · 17 Aug 2026 · Acts 1–4 fully specified · not yet implemented

> **v2 adds:** an Objective Ledger with per-feature checkboxes (§5), a full Education system with knock-on effects across acts (§6), Acts 1–4 authored with objectives (§7), and housing wired into the status meters (§9.3). Decisions from v1.1 stand: ₹ currency, 13–18 audience, Fin as the guide, MVP scope.

---

## 0. Contents

1. [Where the app actually stands today](#1-where-the-app-actually-stands-today)
2. [The core design decision: Life Stage replaces XP Level](#2-the-core-design-decision-life-stage-replaces-xp-level)
3. [Fin — the in-game guide](#3-fin--the-in-game-guide)
4. [The status bar](#4-the-status-bar)
5. [The Objective Ledger — how progression is earned](#5-the-objective-ledger--how-progression-is-earned)
6. [Education — the spine of Acts 1 and 2](#6-education--the-spine-of-acts-1-and-2)
7. [Story mode — Acts 1 to 4, with objectives](#7-story-mode--acts-1-to-4-with-objectives)
8. [Jobs & careers per stage](#8-jobs--careers-per-stage)
9. [Housing — and how it drives the meters](#9-housing--and-how-it-drives-the-meters)
10. [The stock market overhaul](#10-the-stock-market-overhaul)
11. [The Inbox: scams, tips and judgment training](#11-the-inbox-scams-tips-and-judgment-training)
12. [Taking advantage of the 3D city](#12-taking-advantage-of-the-3d-city)
13. [Data model changes](#13-data-model-changes)
14. [Implementation plan — and how we avoid breaking the app](#14-implementation-plan--and-how-we-avoid-breaking-the-app)
15. [What is realistic and what is not](#15-what-is-realistic-and-what-is-not)
16. [Decisions taken, risks, and what's still open](#16-decisions-taken-risks-and-whats-still-open)

---

## 1. Where the app actually stands today

I read the whole repo. Here is the honest state, because the plan depends on it.

### 1.1 What is genuinely built and working

| Area | State |
|---|---|
| **Monorepo** | npm workspaces + turbo; `apps/api` (Express + Zod + JWT + Prisma/Mongo), `apps/web` (React 18 + Vite + R3F + zustand + Tailwind), `apps/worker` (setInterval tick), `packages/{shared,simulation,database,ai-client}` |
| **3D city** | Genuinely impressive. 42×38 tile grid, Kenney kits, 5 avenues × 5 streets, carved island coastline + lighthouse, 9 interactive + ~25 decorative buildings, props, NPC pedestrians, traffic, third-person chase camera, road-only WASD collision, occlusion fade, proximity plaques, HUD rails + building compass |
| **Auth** | Register/login/JWT cookie, parent–child link, consent flags, age brackets, right-to-be-forgotten delete |
| **Ledger** | `Transaction` is append-only with `balanceAfter`; `recordTransaction()` is atomic and rejects negative balances |
| **Market (basic)** | 15 fictional stocks with per-asset GBM drift/volatility; worker steps prices daily and writes `PriceHistory`; monthly salary credit; FD interest; random life events |
| **Investing** | Buy/sell with average-price tracking, fractional shares, panic-sell fee, FD open with maturity date |
| **Quiz** | Hearts (7/day), streaks, Gemini-generated questions with static fallback, XP + coin rewards |
| **AI** | `packages/ai-client` with Gemini client and rule-based fallback for feedback, quiz and learn topics; `FeedbackRequest` audit table with anonymised context |
| **Learn** | 7 authored learning modules with text/example/tip/warning blocks |

### 1.2 What looks built but is not

Three of the nine building overlays are **pure UI with no economy behind them**:

| Overlay | Problem |
|---|---|
| `JobCenterOverlay.tsx` | The tap mini-game shows `+50.00 coins` on completion and calls `refreshGameState()` — but **never calls the API**. No coins are ever credited. |
| `ShopOverlay.tsx` (Style Studio) | Zero API calls. Accessories and colours are bought into `localStorage` via `useCustomizationStore`. **No cash is deducted**, no level check is enforced server-side, and clearing browser storage wipes everything. |
| `DealershipOverlay.tsx` | Same: `buyVehicle()` writes localStorage only. A ₹40,000 supercar costs nothing. |
| `HouseOverlay.tsx` | "Claim +100 🪙" writes a `localStorage` date key and credits nothing. |

### 1.3 Real bugs and dead code to fix before building on top

1. **The market is ticked once per user.** `apps/worker/src/index.ts` loops over every user and inside `processUserTick()` mutates the *global* `Asset.currentPrice`. With 10 users the market takes 10 GBM steps per sim day.
2. **`/api/sim/seed` only seeds stocks, FDs, events and shop items.** `GOLD_ASSETS`, `CRYPTO_ASSETS`, `BOND_ASSETS`, `MUTUAL_FUND_ASSETS` are never inserted, and `unlockLevel` is never written — so every asset defaults to `unlockLevel: 1` and asset gating is silently off.
3. **`CandleData`, `ActiveMacroEvent`, `MarketSentiment` are dead schema.** `CandlestickChart.tsx` fetches `/api/invest/candles` and always gets `[]`. All 12 `MACRO_EVENTS` are unused.
4. **Net worth is wrong for 4 of 6 asset classes.** `calculateNetWorth()` only counts `stock` and `fd`.
5. **Progression logic is copy-pasted 4 times** — `packages/simulation/src/level.ts`, `apps/api/src/services/level.ts`, `apps/worker/src/index.ts`, and inline in `GameHUD.tsx`.
6. **`/api/sim/tick` and the worker disagree**: the route prices only `stock`, the worker prices all five tradeable categories.
7. **Schema/constant conflict**: `GameState.monthlyIncome` defaults to `30000`, `GAME_CONFIG.STARTING_MONTHLY_INCOME` is `50000`.
8. **Quiz question cache is an in-process `Map`** — lost on restart, breaks with more than one API instance.
9. **Hearts reset logic exists in two places** (worker + `/api/quiz/status`) with different triggers.
10. **`README.md` is two READMEs concatenated**, documenting `start.bat` / `setup-database.bat` / pnpm / Postgres — none of which exist here.
11. **Hardcoded fiction in the HUD**: gems always show `350`; "Passive income" is salary ÷ 30.
12. **No tests at all.** `turbo test` is a no-op.

### 1.4 The design problem underneath all of it

**Salary is currently a function of quiz XP.** `updateUserLevel()` calls `getMonthlyIncomeForLevel(level)` = `₹500 + ₹250 × (level−1)`. Answering quiz questions raises your salary. There is no job, no education, no employer, no rent, no life. That is the gap story mode fills — and it means progression is **replaced**, not extended.

---

## 2. The core design decision: Life Stage replaces XP Level

Today one number (`level` 1–10, from XP) gates buildings, assets and shop items and sets salary. That single axis cannot express "a 15-year-old with ₹2 lakh saved still cannot open a brokerage account."

**Three axes replace it:**

```mermaid
flowchart TB
  subgraph AX1["AXIS 1 — LIFE STAGE (story)"]
    direction LR
    S1["Act 1<br/>School<br/>14-17"] --> S2["Act 2<br/>College<br/>18-21"] --> S3["Act 3<br/>First Job<br/>22-26"] --> S4["Act 4<br/>Dependents<br/>27-40"]
  end
  subgraph AX2["AXIS 2 — MONEY SENSE (skill)"]
    direction LR
    M1["Quizzes"] --> M2["Trades debriefed"] --> M3["Scams caught"] --> M4["Fin firmware<br/>modules"]
  end
  subgraph AX3["AXIS 3 — MERIT (education + career)"]
    direction LR
    E1["Grades"] --> E2["Board %"] --> E3["College tier<br/>+ CGPA"] --> E4["Scholarship,<br/>salary band"]
  end
  OBJ["OBJECTIVE LEDGER<br/>(§5) — the only thing<br/>that advances an act"] ==> AX1
  AX1 --> W["What exists in the world"]
  AX2 --> H["How well you can see it"]
  AX3 --> Q["How much you earn from it"]
```

- **Life Stage** advances *only* by completing required objectives (§5). It gates what exists: buildings, jobs, assets, bills. Not buyable, not grindable.
- **Money Sense** gates capability and visibility: order types, news-credibility badges, the Source Ledger, research depth.
- **Merit** (§6) gates earning power: allowance, scholarship, college tier, starting salary, promotion speed.

Concretely: `BuildingConfig.minLevel` → `minStage` + `requires: ['bank_account']`; `Asset.unlockLevel` → `unlockStage` + `requiresDemat`. Both keep a backward-compatible shim during migration (§14.3).

**Money units.** Storage stays integer subunits (`cash: 100000` = 100000 paise); only the display layer changes — `formatCoins()` → `formatMoney()` rendering `₹1,000`. Every figure in this document is the live spec.

**Time.** Three clocks:

| Clock | Rate | Drives |
|---|---|---|
| Market session | 1 trading day = 6 real min open + 1.5 min close interlude | candles, orders, news resolution |
| Calendar | advances with each trading day | salary, rent, EMI, bills, SIP, interest, **school terms** |
| Story | advances on **objective completion**, with narrated skips at act boundaries | acts, age, education stage |

Plus `Sleep → next morning`, an unlockable 2×/4× fast-forward, and a **Demo Mode** env flag compressing everything ~20× so an examiner can see a whole act in minutes. Build Demo Mode in week 1, not at the end.

---

## 3. Fin — the in-game guide

> **Fin.** A palm-sized, coin-shaped drone that hovers at your shoulder. You're issued a refurbished unit in Chapter 1 — it has already walked four thousand-odd people through their first paycheque and it remembers every mistake they made. Dry, deadpan, allergic to hype. It does not cheer.

**Why a drone earns its place at 13–18 — and costs less to build:**

- **No walk cycle, no pathfinding.** It floats, follows and bobs. `PlayerCharacter` already broadcasts `playerPosition`, so Fin is a lerp-follow plus a sine bob — materially cheaper than a humanoid NPC pathing along `ROAD_CONFIG` with an animation set.
- **It is diegetically the UI.** A drone can legitimately project the status bar, the objective checklist and the news ticker. The HUD stops being chrome and becomes an object in the world.
- **It gives the AI Advisor tower a purpose.** Fin is the client; that building is where you flash its firmware — connecting the existing `AdvisorOverlay` and Gemini path to the fiction.
- **Keeping it un-cute is the trick.** For teenagers a bubbly mascot reads as childish. Fin is terse, factual, faintly sarcastic — a diagnostic tool with opinions.

**Case files instead of a backstory.** *"Owner 3,181 bought this on a forwarded tip. Owner 3,181 is why I have a recovery mode."* Same pedagogy — learn from someone else's loss — with no character history to write.

**Firmware as progression.** Money Sense unlocks modules you can see bolted onto Fin:

| Module | Unlock | Effect |
|---|---|---|
| Objective Ledger | Ch. 1 | the checklist panel itself (§5) |
| Order Desk I / II / III | MS ≥ 25 / 40 / 60 | limit → stop-loss → bracket orders |
| Credibility Scanner | MS ≥ 30 | source-tier badges on news |
| Source Ledger | MS ≥ 45 | per-source accuracy history (§10.3) |
| Research Suite | MS ≥ 55 | full fundamentals + earnings history |
| Risk Monitor | MS ≥ 70 | concentration and drawdown warnings before you confirm an order |

**How Fin appears:**

| Channel | Use | Build cost |
|---|---|---|
| **Floating beside you in 3D** | Follows at shoulder height, drifts ahead to point at the next objective, ring colour = state | Procedural geometry (cylinder + torus + emissive lens), same spirit as `Vehicle3D` — no new art assets |
| **Projected dialogue panel** | Typewriter text + 1–3 reply choices; some choices *are* the lesson | New `DialogueOverlay.tsx` (~200 lines), data-driven |
| **Objective panel** | The checklist (§5.4) | `ObjectivePanel.tsx` |
| **Phone messages** | Nudges, weekly recap, "you paid ₹63 in fees to make ₹40" | Feeds the same Inbox as the scams (§11) |
| **Barge-in** | Drops in front of you before an irreversible mistake **once**, then never again for that lesson | Story flag per lesson |

**Look:** brushed brass coin ~1 unit across, single dark lens, thin holographic ring — white idle, amber advising, red warning.

**Voice rules:**

1. **Never predicts prices.** Frames how to think, never what will happen. Pedagogically correct and legally clean (risk #2).
2. **Short.** Max 2 sentences per bubble, 3 bubbles per beat.
3. **Cites case files, not opinions.**
4. **Never blocks.** It warns, you may ignore it, the consequence teaches.
5. **Never celebrates a win.** Reports the number *and* the cost. Profit is not praise.
6. **Fades out.** Heavy in Act 1, near-silent by Act 4 outside act boundaries.

---

## 4. The status bar

Replaces the single XP pill. Six meters, every one mechanically load-bearing.

| Meter | Range | Rises with | Falls with | What it gates |
|---|---|---|---|---|
| 💰 **Money** | ₹ cash + net worth | income, returns | spending, bills, losses | everything |
| 🎓 **Education** | None → Class 10 → Stream → Class 12 → Degree → PG/Cert (+ grades) | attending, studying, exams | skipping, failing, dropping out | allowance, scholarship, jobs, salary band (§6) |
| 💼 **Career** | track + rank 1–5 + performance % | shifts, appraisals, certifications | absence, burnout, layoffs | salary, loan eligibility |
| ❤️ **Wellbeing** | 0–100, three components: **Energy · Health · Happiness** | sleep, food, leisure, good housing, insurance | overwork, all-nighters, bad housing, rent burden, medical events | study efficiency, work performance, exam results, illness odds |
| ⭐ **Standing** | credit score 300–900 + trust | on-time EMI, reporting scams, owning a home | missed payments, defaults, falling for scams | loan approval **and interest rate**, rental deposits |
| 🧠 **Money Sense** | 0–100 (was XP) | quizzes, debriefed trades, scam catches | — | Fin's modules, order types, research depth |

**Wellbeing's three components** exist so the causes stay legible:

| Component | Driven by | Feeds |
|---|---|---|
| **Energy** | sleep slots, shift load, commute time | how many slots you can use tomorrow |
| **Health** | food quality, gym, medical events, insurance | illness probability, medical event severity |
| **Happiness** | **housing tier (§9.3)**, leisure, social slots, rent burden, grades | study efficiency multiplier, work performance |

Housing is the single largest input to Happiness, and Happiness multiplies study efficiency — which is how §9 and §6 close into a loop rather than sitting as separate menus.

**On screen:** compact vertical stack under the avatar card — icon + 6px bar, expanding to a labelled panel on hover/tap that names the top three contributors to each meter ("Happiness 62: hostel +8, rent burden −4, last report card +6"). Never show a number without its causes; a meter you cannot explain is a meter the player ignores. `StatusPanels.tsx` bottom-left retires into it.

---

## 5. The Objective Ledger — how progression is earned

Nothing advances on a timer or a purchase. **Every act, every feature unlock and every Fin module is earned by completing objectives**, and the player can always see exactly which ones remain.

### 5.1 Objective types

Six declarative types cover everything in the game. Declarative matters: each is a data descriptor the server can verify, not a hand-written callback, so they're serialisable, testable and impossible to fake from the client.

| Type | Shape | Example |
|---|---|---|
| `action` | did event X happen, N times | "Open a savings account" · "Complete 3 gigs" |
| `threshold` | metric compared to a value | "Save ₹5,000" · "Attendance ≥ 75%" · "CGPA ≥ 7.5" |
| `streak` | X on N consecutive days/terms | "Study 5 days running" · "Pay EMI on time 6 months" |
| `choice` | a decision was made (auto-completes on either branch) | "Choose your stream" · "Decide: sell, hold or keep SIP-ing" |
| `avoid` | X did *not* happen for a window | "No impulse buys for 14 days" · "Don't act on any unverified tip for a term" |
| `composite` | all / any / N-of-M child objectives | "Any 2 of these 3 income sources" |

```ts
// packages/shared/src/story/objectives.ts
type ObjectiveDef = {
  id: string;                      // 'a1c3-open-account'
  chapterId: string;
  title: string;                   // shown on the checkbox
  hint?: string;                   // Fin's nudge, revealed after 2 sim days idle
  required: boolean;               // false = stretch goal, never gates the act
  hidden?: boolean;                // revealed by a trigger, for story surprises
  repeatable?: false;
  verify:
    | { kind: 'action';    event: DomainEvent; count?: number; where?: Filter }
    | { kind: 'threshold'; metric: MetricPath; op: '>=' | '<=' | '=='; value: number }
    | { kind: 'streak';    event: DomainEvent; unit: 'day'|'month'|'term'; length: number }
    | { kind: 'choice';    decisionId: string }
    | { kind: 'avoid';     event: DomainEvent; windowDays: number }
    | { kind: 'composite'; mode: 'all'|'any'|'n_of'; n?: number; children: string[] };
  rewards?: { moneySense?: number; cash?: number; unlocks?: string[] };
  failIf?: { kind: 'threshold'; metric: MetricPath; op: '<'; value: number };  // → 'missed'
};
```

`MetricPath` is a small whitelist (`cash`, `savings.total`, `education.attendance`, `education.cgpa`, `housing.tier`, `meters.happiness`, `portfolio.value`, `scamRadar.precision`, …) resolved by one pure function with a unit test per path. No arbitrary expressions — that keeps the whole system auditable and is what makes it safe to author content quickly.

### 5.2 States

| State | Glyph | Rendering | Meaning |
|---|---|---|---|
| Locked | 🔒 | greyed, title hidden if `hidden` | prerequisite chapter not reached |
| Active | ☐ | normal weight | in progress; shows live progress `2/3` or `₹3,200 / ₹5,000` |
| Complete | ☑ | **struck through**, dimmed | done; shows what it paid out |
| Missed | ✗ | struck through in amber, kept visible | the window closed or `failIf` tripped. **Never hidden** — it shows what you would have earned, which is the lesson |
| Expired | ⊘ | struck through, grey | time-limited and no longer offered |

Missed objectives deliberately stay on the list. A checklist that quietly deletes your failures teaches nothing; one that keeps them visible with the forgone reward attached is the cheapest feedback mechanism in the whole design.

### 5.3 Advancement rule

```
chapter complete  ⟺  all required objectives ∈ {complete}
act advances      ⟺  all chapters complete  ∧  milestone decision made
```

- **Stretch objectives** never gate anything; they pay Money Sense, cash or cosmetics.
- **Missed required objectives** do not hard-block: each act's Milestone offers a *recovery path* (a make-up task at a cost) so nobody is stranded — but the Debrief records that you took it.
- Feature unlocks are objective-driven too: the Market's Order Desk II opens when you've completed *Market Mastery* items 1–4, not at an arbitrary level.

### 5.4 The panel — checkboxes, strike-through, collapse per feature

The thing you asked for, precisely:

```
┌─ OBJECTIVES ────────────────────────── [Show completed ✓] ─┐
│                                                             │
│ ▾ ACT 1 · CH 3 — First Bank Account            2/3   ●●○   │
│     ☑ ̶W̶a̶l̶k̶ ̶t̶o̶ ̶t̶h̶e̶ ̶B̶a̶n̶k̶ ̶w̶i̶t̶h̶ ̶a̶ ̶p̶a̶r̶e̶n̶t̶            +5 MS  │
│     ☑ ̶O̶p̶e̶n̶ ̶a̶ ̶m̶i̶n̶o̶r̶ ̶s̶a̶v̶i̶n̶g̶s̶ ̶a̶c̶c̶o̶u̶n̶t̶              +10 MS │
│     ☐ Deposit ₹1,000 and hold 30 days   ₹640/₹1,000        │
│     ✗ ̶D̶e̶p̶o̶s̶i̶t̶ ̶b̶e̶f̶o̶r̶e̶ ̶t̶h̶e̶ ̶t̶e̶r̶m̶ ̶e̶n̶d̶s̶     missed · was +₹500 │
│                                                             │
│ ▸ ACT 1 · CH 4 — Dog Walk Economy              0/3   ○○○   │
│ ▸ 🎓 EDUCATION — Term 1                        4/6   ●●●●○○ │
│ ▸ 🏦 BANK MASTERY                              2/6         │
│ ▸ 📈 MARKET MASTERY                            🔒 Act 2     │
│ ▸ 🏠 HOME                                      1/4         │
│ ▸ 📥 SCAM RADAR                                3/8         │
└─────────────────────────────────────────────────────────────┘
```

- Every group is **independently collapsible** (`▾` / `▸`), state persisted per user so the panel remembers how you like it.
- **`Show completed` toggles struck-through items in and out** — collapsed by default once a group is finished, so the list stays short without losing the record.
- Progress dots and `n/m` on the collapsed header, so a closed group still tells you where you stand.
- Story groups appear in act/chapter order; **feature groups (Education, Bank, Market, Home, Scam Radar, Jobs, Business) are permanent** and persist across acts.
- Tapping an objective points Fin at the relevant place: it drifts off and drops a waypoint on the building or opens the right overlay.
- Keyboard: `J` toggles the panel, arrow keys move, `Space` collapses/expands. Same shortcut discipline as the existing rails.

### 5.5 Feature mastery checklists

Permanent per-feature lists. These are what unlock tools, so the player always knows how to progress a system rather than guessing.

<details><summary><b>🏦 Bank Mastery</b> — unlocks: FD ladder view, auto-sweep, loan pre-approval</summary>

- [ ] Open a savings account
- [ ] Make a deposit and let it earn one interest credit
- [ ] Open your first fixed deposit
- [ ] Hold an FD to maturity without breaking it
- [ ] Compare two FD tenures before choosing *(stretch)*
- [ ] Build 3 months of expenses as an emergency fund → **unlocks live trading**
- [ ] Ladder 3 FDs with staggered maturities *(stretch)* → **unlocks FD ladder view**
</details>

<details><summary><b>📈 Market Mastery</b> — unlocks: Order Desk I–III, Research Suite</summary>

- [ ] Add 5 stocks to a watchlist
- [ ] Read one company's fundamentals card before buying it
- [ ] Place your first market order
- [ ] Place a limit order that does *not* fill, and understand why → **Order Desk II**
- [ ] Set a stop-loss and let it trigger → **Order Desk III**
- [ ] Start a SIP and keep it for 6 months
- [ ] Hold any position through a −15% drawdown without selling
- [ ] Beat, or knowingly lose to, FINDEX-50 over a full act *(either counts — the objective is knowing which)*
- [ ] Calculate the total fees you paid in one act *(stretch)*
</details>

<details><summary><b>🎓 Education</b> — per term, regenerated each term (§6)</summary>

- [ ] Attendance ≥ 75% in every subject
- [ ] Reach mastery ≥ 60 in 3 subjects
- [ ] Study on 5 consecutive days
- [ ] Sit every term exam
- [ ] Term percentage ≥ 75% → **allowance revision**
- [ ] Top 10 in class rank *(stretch)*
</details>

<details><summary><b>🏠 Home</b> — unlocks: upgrade catalogue, landlord negotiation</summary>

- [ ] Move out of your parents' home
- [ ] Keep rent burden under 40% of income for 3 months
- [ ] Buy one upgrade that pays for itself (solar) and see the payback period
- [ ] Insure your home before a repair event *(stretch)*
</details>

<details><summary><b>📥 Scam Radar</b> — unlocks: Credibility Scanner, Source Ledger</summary>

- [ ] Verify a sender before acting on a message
- [ ] Report your first scam correctly
- [ ] Catch a fake adviser-registration number
- [ ] Survive a pump-and-dump tip without buying
- [ ] Reach precision ≥ 80% over 30 messages → **Credibility Scanner**
- [ ] Reach recall ≥ 80% over 30 messages → **Source Ledger**
- [ ] Correctly *ignore* a legitimate message you suspected *(calibration, not paranoia)*
- [ ] Identify all 12 archetypes at least once *(stretch)*
</details>

<details><summary><b>💼 Work</b> — unlocks: negotiation, second track</summary>

- [ ] Complete your first gig
- [ ] Set your own rate and get hired at it
- [ ] Hold a part-time job for a full term
- [ ] Get an appraisal above 8%
- [ ] Earn one certification
- [ ] Survive a layoff cycle with 6 months of runway
</details>

### 5.6 Engineering the evaluator

**Event-driven, not polled.** Every domain mutation already flows through a small number of choke points — `recordTransaction()`, order fill, exam grade, message triage, housing change. Each emits a typed `DomainEvent` onto an in-process bus; the objective evaluator subscribes, loads only the objectives whose `verify.event` matches, re-evaluates them, and writes back. Costs one query per event instead of a cron sweep, and it cannot be gamed by refreshing the client.

```
recordTransaction ──┐
order.filled ───────┤
exam.graded ────────┼──▶ DomainEvent bus ──▶ ObjectiveEvaluator ──▶ ObjectiveProgress
message.triaged ────┤                              │
housing.changed ────┘                              ├──▶ chapter complete? ──▶ StoryEngine
                                                   └──▶ rewards → ledger + meters
```

- `threshold` objectives re-evaluate on the events that can move their metric (a whitelist per `MetricPath`), plus once at each calendar rollover for time-based ones.
- All reward payouts go through `recordTransaction()` — never a direct `gameState.update`. That keeps the ledger the single source of truth, which is the property the current Job Center bug violates.
- Idempotency: every completion writes `{objectiveId, userId}` with a unique index, so a duplicated event cannot double-pay.
- The evaluator is a **pure function** `(objectiveDef, snapshot) → state` with the I/O outside it. That's what makes it unit-testable, and it's where the tests go first.

---

## 6. Education — the spine of Acts 1 and 2

You asked for education to be a big, playable part of school and college, with consequences that show up for the rest of the game if you neglect it. This is the system that does it — and because Act 4 reuses it with *your child* as the student, it earns its build cost twice.

### 6.1 The term loop

Each academic year = **2 terms**. Each term = 8 sim weeks, and each week is a grid of **14 usable slots** (2 per day) competing between: `class` (auto-booked on weekdays), `study`, `work` (gig/shift), `leisure`, `chores`, `market` (watching the session).

```mermaid
flowchart LR
  W["Weekly slots<br/>(14)"] --> C["Attend class"] & S["Study"] & J["Work a shift"] & L["Leisure"]
  C --> AT["Attendance %"]
  S --> MA["Subject mastery"]
  J --> MO["₹ income"]
  L --> HA["Happiness"]
  HA -->|"multiplier"| S
  AT -->|"< 75% = barred"| EX["TERM EXAM<br/>(playable quiz)"]
  MA -->|"40% of score"| EX
  EX --> RC["Report card<br/>grades + rank"]
  RC --> AL["Parents revise<br/>allowance"] & SC["Scholarship<br/>eligibility"] & ST["Stream / college<br/>tier"]
```

The tension is deliberate and it is the whole point: **slots spent working are slots not spent studying**, and money now costs earning power later. That trade is the most honest financial lesson in the game, and it is impossible to express without a scheduler.

### 6.2 Subjects and mastery

Five subjects. School: Maths, Science, English, Social Studies, Commerce. College: five by course, plus one elective.

Each subject has `mastery` 0–100:

```
Δmastery = 6.0
         × wellbeingFactor      // 0.4 + 0.6 × (happiness+energy)/200 → tired study is ~40% effective
         × deskBonus            // ×1.15 with the study-desk upgrade (§9)
         × housingStudyMult     // ×0.9 parents' home … ×1.2 owned home (§9.3)
         × coachingBonus        // ×1.25 while paying for coaching
         × diminishing(n)       // 1st slot today ×1.0, 2nd ×0.7, 3rd ×0.45
mastery decays 2 / week without a study slot in that subject
```

Three real lessons fall straight out of the formula, with no lecture attached: studying while exhausted is nearly wasted effort; spacing beats cramming; and consistency compounds exactly the way a SIP does — Fin makes that comparison explicitly in Act 2, and it is the strongest analogy in the whole curriculum.

### 6.3 Attendance

Every skipped class costs 1.5% attendance in that subject. Below **75%** you are barred from that subject's exam and take an automatic F unless you spend a make-up (fee + 2 slots). Realistic, and it makes "just take one more shift" a decision with teeth.

### 6.4 Exams are played, not rolled

The term exam reuses the existing quiz engine (`packages/ai-client` generator + static bank), hearts disabled:

```
examScore = 0.60 × quizPerformance + 0.40 × (mastery / 100)
```

Mastery also sets the difficulty band of the questions drawn. So studying visibly matters (40% directly, plus easier questions), and the player still *plays* the exam rather than watching a dice roll. Nothing about your grade is hidden from you.

| Score | Grade | Note |
|---|---|---|
| ≥ 90 | A+ | |
| 80–89 | A | |
| 70–79 | B | |
| 60–69 | C | |
| 50–59 | D | |
| < 50 | F | supplementary exam: ₹1,200 fee + 4 slots |

Term percentage = mean across subjects. Class rank is drawn against a simulated cohort, so "78%" has social meaning.

### 6.5 The report card → allowance (the chain you asked for)

Term end: report card screen, parents react, **allowance is revised for the next term.** This is the first time in the game that past performance changes future income, and it teaches the pattern that scholarships, appraisals and credit scores all repeat later.

| Term % | Weekly allowance | Parents also offer |
|---|---|---|
| ≥ 90 | ₹300 → **₹500** | ₹2,000 bonus + they'll fund a laptop |
| 80–89 | → **₹425** | ₹1,000 bonus |
| 70–79 | → **₹350** | — |
| 60–69 | ₹300 unchanged | "we'd like to see better" |
| 50–59 | → **₹225** | — |
| < 50 | → **₹150** | coaching becomes mandatory (your slots, their money) |

Parent-funded extras are always **conditional** — a laptop for an A, coaching forced by an F. Fin names it: *"That's a performance-linked payout. Your first one. You'll see the same shape in an appraisal and a scholarship."*

### 6.6 Stream choice (after Class 10) — a real branch

| Stream | Opens | Money Sense |
|---|---|---|
| **Science** | Engineering, Medicine → Tech career track | — |
| **Commerce** | B.Com, CA, BBA → Finance/Analyst track | **+10% Money Sense gain for the rest of the game** |
| **Arts** | Humanities, Design, Public service → Public-sector/Teaching track | +5% Standing (community events) |

Gated on Class 10 grades: Science needs ≥ 70% in Maths *and* Science. So a choice you wanted can be closed by a term you coasted through — which is exactly how it works.

### 6.7 Board exam → college tier

Act 1's Milestone. Class 12 percentage sets what Act 2 costs and what Act 3 pays.

| Board % | College tier | Annual fee | Placement median (Act 3 start) | Scholarship odds |
|---|---|---|---|---|
| ≥ 92 | Tier 1 government / elite | ₹40,000 | ₹8.5 LPA | merit 50–100% very likely |
| 82–91 | Tier 1 private | ₹1,80,000 | ₹6.5 LPA | merit 25–50% |
| 72–81 | Tier 2 | ₹1,10,000 | ₹4.2 LPA | merit 25% |
| 60–71 | Tier 3 | ₹75,000 | ₹3.0 LPA | need-based only |
| < 60 | Open / distance + full-time work | ₹25,000 | — | — |

Note the trap the table sets up, deliberately: the elite tier is also the *cheapest*, so a strong Act 1 makes Act 2 dramatically easier on both sides — fees down, earning power up. Nothing states this. The player works it out from the table, and that realisation is worth more than being told.

### 6.8 College: CGPA, scholarships, and the money chain

Three years, 6 semesters (2 story terms per year). Same slot loop, now competing with part-time work, freelancing and the market.

**CGPA** 0–10, computed per semester from the same exam system, carried cumulatively.

**Scholarship engine — the mechanic you asked for, in full:**

| Type | Condition | Award | Renewal |
|---|---|---|---|
| **Merit** | previous year CGPA ≥ 8.5 | 100% tuition waiver | re-checked every year — **it can be lost** |
| Merit | CGPA 7.5–8.49 | 50% waiver | annual |
| Merit | CGPA 6.5–7.49 | 25% waiver | annual |
| **Need-based** | household income flag (set at character creation) | 40% waiver | unconditional |
| **Merit-cum-means** | both | up to 100% + ₹2,000/mo stipend | annual |

And the knock-on you specifically described:

```
Good Act 1 grades  →  higher board %  →  better + cheaper college
                                              ↓
             Good college CGPA  →  scholarship covers ₹90,000 of fees
                                              ↓
        Parents' outlay drops  →  they pass part of it back to you
                                   (monthly transfer ₹4,000 → ₹7,000)
                                              ↓
              Smaller education loan  →  smaller EMI in Act 3
                                              ↓
                        More investable surplus at 22 than your friends
```

Fin states the number, once, plainly: *"You saved them ₹90,000 this year. They're passing ₹3,000 a month of it back. That's not a gift, it's a dividend."*

**And the mirror path is equally playable, not a fail state.** No scholarship → ₹4L education loan at 9% → ₹8,200 EMI from month one of Act 3 → ~₹1.9L of interest across the tenure. You can still win from there; you start a lap behind, and the game shows you exactly how far and why.

### 6.9 Persistent effects — why neglecting education shows up forever

| Effect | Driven by | First visible |
|---|---|---|
| Weekly allowance | last term % | Act 1, term 2 |
| Parent-funded extras (laptop, coaching, trip) | grades | Act 1 |
| Stream, and therefore career tracks | Class 10 grades | Act 1 |
| College tier + annual fee | board % | Act 2 ch. 1 |
| Scholarship % | CGPA, re-checked yearly | Act 2 ch. 3 |
| Family monthly transfer | scholarship savings | Act 2 ch. 3 |
| Education loan size → EMI | fees − scholarship − savings | Act 3 ch. 2 |
| Internship tier and stipend | CGPA ≥ 7.0 | Act 2 ch. 6 |
| Starting salary band | college tier × CGPA | Act 3 ch. 1 |
| Interview success probability | Education + Skills + Wellbeing + Money Sense | Act 2 ch. 8 |
| Promotion speed | certifications | Act 3 ch. 8 |
| Loan interest rate offered | Standing, which education indirectly builds | Act 4 ch. 2 |
| **Your child's school tier** | your income and choices in Act 4 | Act 4 ch. 3 |

### 6.10 Failure paths that are not dead ends

- **Fail a subject** → supplementary exam (₹1,200 + 4 slots). Two failures in a term → year repeat, one story-year time cost.
- **Drop out** → fully playable. Career capped to gig/trade/sales tracks with a lower ceiling; entrepreneurship stays wide open. The game **does not moralise** — it shows the ceiling and lets you go build a business under it.
- **Gap year** → work full-time for a year, re-enter with savings and a Wellbeing reset but a year behind.
- **Attendance bar** → make-up exam route.

Every path continues. The design principle: education changes your *slope*, never your ability to play.

---

## 7. Story mode — Acts 1 to 4, with objectives

Each chapter lists its objectives as they'll appear in the panel (§5.4): `[R]` required (gates the act), `[S]` stretch. Groups are collapsible here for the same reason they are in-game.

> **Scope note.** Acts 1–4 are fully specified below. Under the MVP (§14.1) Acts 1–2 get built first, Acts 3–4 follow in weeks 9–15. Act 5 stays a one-paragraph outline.

---

### Act 1 — "Pocket Money" · Age 14–17 · School

**Setting.** You live with your parents in the outer residential block (`house-7`). Weekly allowance ₹300. Money is small enough that every rupee is a visible decision. **The Stock Market building is locked and Fin tells you why** — you cannot legally hold a demat account at 15. The lock is a lesson, delivered once, then dropped.

| Unlocked | Locked, with an in-fiction reason |
|---|---|
| Home, School, Bank (minor savings a/c), Job Center (gigs), Mall, Quiz Hall | Stock Market ("18 + a demat account"), Dealership ("licence at 18"), Business Center, AI Advisor, all credit |

<details open><summary><b>Ch 1 — "The ₹300 Problem"</b> · needs vs wants, opportunity cost</summary>

Allowance arrives. Three things you want cost ₹250, ₹400 and ₹1,200.

- [ ] `[R]` Sort 6 items into Needs and Wants
- [ ] `[R]` Spend at most ₹150 of your first ₹300
- [ ] `[R]` Name one thing you gave up to afford another *(choice)*
- [ ] `[S]` End the week with ₹200+ unspent → +₹100
</details>

<details><summary><b>Ch 2 — "Fin's Jar Trick"</b> · pay yourself first</summary>

- [ ] `[R]` Split an allowance into Spend / Save / Goal before spending any of it
- [ ] `[R]` Set a savings goal with a target and a date
- [ ] `[R]` Do it again next week, unprompted *(streak: 2 terms of weeks)*
- [ ] `[S]` Keep the Save jar untouched for 4 weeks → +15 MS
</details>

<details><summary><b>Ch 3 — "First Bank Account"</b> · what a bank does, simple interest</summary>

- [ ] `[R]` Walk to the Bank with a parent *(location-locked)*
- [ ] `[R]` Open a minor savings account
- [ ] `[R]` Deposit ₹1,000 and hold it for 30 days
- [ ] `[R]` See your first interest credit and find it in the ledger
- [ ] `[S]` Predict the interest before it lands, within ₹5 → +20 MS
</details>

<details><summary><b>Ch 4 — "Dog Walk Economy"</b> · earning, pricing your time</summary>

- [ ] `[R]` Take a gig from the plaza bulletin board
- [ ] `[R]` Complete the walking route inside the time limit
- [ ] `[R]` Set your own rate and get hired at it
- [ ] `[R]` Complete 3 gigs total
- [ ] `[S]` Price yourself out of a job once, then correct it → +15 MS *(failure as content)*
</details>

<details><summary><b>Ch 5 — "The Sneaker Trap"</b> · FOMO marketing, borrowing from friends</summary>

A 40%-off billboard with a live timer appears on your route home. You're ₹700 short.

- [ ] `[R]` Decide: skip / raid the Goal jar / ask parents / borrow from a friend *(choice)*
- [ ] `[R]` If you borrowed — repay in full by the agreed date
- [ ] `[S]` Walk past it and still hit your savings goal that week → +25 MS
- [ ] `failIf` Goal jar hits ₹0 → **✗ missed: "Protect the Goal jar"** — stays on the list showing the ₹500 bonus you forfeited
</details>

<details><summary><b>Ch 6 — "The Free Gift Kiosk"</b> · first scam: OTPs, free is bait</summary>

- [ ] `[R]` Visit the mall kiosk offering a free phone case for "just your number"
- [ ] `[R]` Refuse to share an OTP *(hard-fail objective: sharing it costs ₹2,000 and 3 sim days of frozen bank access)*
- [ ] `[R]` Report the kiosk → **unlocks Scam Radar**
- [ ] `[S]` Spot the second kiosk without Fin's prompt → +20 MS
</details>

<details><summary><b>Ch 7 — "The Recurring Deposit"</b> · compounding, commitment devices</summary>

- [ ] `[R]` Open an RD at ₹200/month
- [ ] `[R]` Keep it funded 6 consecutive months *(streak)*
- [ ] `[R]` Watch Fin project the 12-month curve on your bedroom wall
- [ ] `[S]` Compare it against the same money left in the Spend jar → +25 MS
</details>

<details><summary><b>🎓 Education group (runs across all 7 chapters)</b></summary>

- [ ] `[R]` Attendance ≥ 75% in every subject, both terms
- [ ] `[R]` Sit all 5 term-1 exams
- [ ] `[R]` Reach mastery ≥ 60 in 3 subjects
- [ ] `[R]` Choose your stream after Class 10 *(choice)*
- [ ] `[R]` Sit the board exam
- [ ] `[S]` Term % ≥ 80 → allowance to ₹425 and a ₹1,000 bonus
- [ ] `[S]` Top 10 class rank → +30 MS
</details>

**Milestone — Board exam term.** Eight weeks, 14 slots each. Extra shifts (money now, grades down) or study (grades, no money). The game never says which is right; the Debrief prices both.

**Debrief.** Savings rate · goal completion · scam catches · board % → college tier · what the extra shifts earned vs what they cost in college fees. Fin: *"You made ₹4,200 this year. The 11 shifts you took instead of studying cost you Tier 1 by 3%. Tier 2 fees are ₹70,000 more. Your call, but now you know the number."*

---

### Act 2 — "The Hostel Years" · Age 18–21 · College

**Setting.** Time skip. Hostel — your first rent-like expense and the first time nobody restocks the fridge. Fees are real money: self-funded, family-funded, scholarship-covered, or an **education loan** you'll still be repaying in Act 3.

| Newly unlocked | Still locked |
|---|---|
| Stock Market (**read-only for 2 chapters**, then live), Hostel, part-time jobs, freelance marketplace, index fund + SIP, debit card, scooter, AI Advisor (Fin's firmware shop) | Credit card (needs income proof), home loan, Business Center, shorting/margin |

<details><summary><b>Ch 1 — "Fees, Mess and Maths"</b> · budgeting a fixed period</summary>

- [ ] `[R]` Build a semester budget from real line items (fees, mess, laundry, data, travel home)
- [ ] `[R]` Separate fixed from variable costs
- [ ] `[R]` End the semester within 10% of your own budget
- [ ] `[S]` End it under budget → +25 MS
</details>

<details><summary><b>Ch 2 — "The Loan Papers"</b> · interest is the price of time</summary>

- [ ] `[R]` See the full repayment table for a ₹4L loan at 9% *(the game's most sobering screen)*
- [ ] `[R]` Decide your funding mix: savings / family / scholarship / loan *(choice)*
- [ ] `[R]` State the total you'll repay, before signing
- [ ] `[S]` Reduce the loan by ≥ ₹50,000 using your own savings → +30 MS
</details>

<details><summary><b>Ch 3 — "The Scholarship Letter"</b> · performance-linked income (§6.8)</summary>

- [ ] `[R]` Reach CGPA ≥ 6.5 in year 1 → scholarship tier assessed
- [ ] `[R]` Apply for the scholarship you qualify for *(location-locked: college office)*
- [ ] `[R]` See the family transfer rise as a result
- [ ] `[S]` CGPA ≥ 8.5 → 100% waiver + ₹2,000/mo stipend → +50 MS
- [ ] `failIf` CGPA drops below your tier's renewal bar → **✗ "Scholarship not renewed"**, and the fee reappears next year
</details>

<details><summary><b>Ch 4 — "Two Jobs, One Timetable"</b> · time for money, income volatility</summary>

- [ ] `[R]` Work a part-time shift and a freelance project in the same week
- [ ] `[R]` Keep attendance ≥ 75% while doing it
- [ ] `[R]` Get ghosted by a freelance client and survive the month *(scripted)*
- [ ] `[S]` Earn ₹15,000 in a term without dropping below 75% attendance → +40 MS
- [ ] `failIf` Wellbeing < 25 → **✗ "Burnout"**: one week of slots lost
</details>

<details><summary><b>Ch 5 — "Window Shopping the Market"</b> · a share is a slice of a business</summary>

Stock Market opens **look-only**. Watchlist and paper portfolio; live orders are refused with a reason.

- [ ] `[R]` Add 5 companies to a watchlist
- [ ] `[R]` Read one fundamentals card end to end
- [ ] `[R]` Paper-trade for 2 sim weeks
- [ ] `[R]` Explain, in a 3-option prompt, why price ≠ value *(choice)*
- [ ] `[S]` Beat your own paper portfolio's benchmark → +20 MS
</details>

<details><summary><b>Ch 6 — "₹500 a Month"</b> · rupee-cost averaging</summary>

- [ ] `[R]` Start a ₹500/month SIP into FINDEX-50
- [ ] `[R]` Keep it running 6 consecutive months *(streak)*
- [ ] `[R]` Compare it against a single lump-sum entry at the same date
- [ ] `[S]` Keep it running through the Act 3 crash without pausing → +60 MS *(hidden until Act 3)*
</details>

<details><summary><b>Ch 7 — "The Tip That Wasn't"</b> · pump-and-dump, unregistered advisers</summary>

A classmate forwards a Telegram channel promising 3× on a small-cap. It spikes 18%, then falls 40%.

- [ ] `[R]` Verify the channel's claimed adviser registration *(it fails)*
- [ ] `[R]` Decide: buy / ignore / report *(choice — all three progress)*
- [ ] `[R]` Read the post-mortem → **unlocks Source Ledger**
- [ ] `[S]` Ignore it *and* report it → +40 MS, +Standing
</details>

<details><summary><b>Ch 8 — "Six Months in a Jar"</b> · emergency fund first — hard gate on live trading</summary>

- [ ] `[R]` Build 3 months of expenses in cash or FD
- [ ] `[R]` Keep it intact for 30 days
- [ ] `[R]` **→ live trading unlocks** (this is the gate, and Fin will not negotiate)
- [ ] `[S]` Reach 6 months → +50 MS, Order Desk II early
</details>

<details><summary><b>Ch 9 — "Placement Season"</b> · CTC ≠ take-home</summary>

- [ ] `[R]` Sit 3 interviews *(skill-check: Education + Skills + Wellbeing + Money Sense)*
- [ ] `[R]` Earn at least one offer
- [ ] `[R]` Convert a CTC figure to monthly take-home correctly
- [ ] `[R]` Choose an offer *(Milestone choice)*
- [ ] `[S]` Land a Tier-1 offer with CGPA ≥ 8 → +50 MS
</details>

**Milestone.** Pick your first job: highest pay / best learning / nearest home. No correct answer; it shapes Act 3's salary, promotion speed and commute.

**Debrief.** Fees paid vs scholarship saved · loan taken and its Act 3 EMI · CGPA → salary band · SIP value vs the same money spent · scam calls. The chain from §6.8 is drawn as a diagram with your actual numbers in it.

---

### Act 3 — "First Salary" · Age 22–26 · Working Professional

**Setting.** Your own rented flat. A salary slip with deductions. Every adult money system arrives — deliberately one per chapter.

| Newly unlocked | Still locked |
|---|---|
| Full trading (limit + stop-loss), credit card, term + health insurance, PG/solo flat, car loan, tax filing, Business Center (side hustle), promotions, certifications | Home loan (needs 2 yrs tenure + credit score), shorting, margin |

<details><summary><b>Ch 1 — "₹42,000 Becomes ₹31,400"</b> · gross vs net</summary>

- [ ] `[R]` Read your first salary slip and identify basic, HRA, PF, professional tax, TDS
- [ ] `[R]` Correctly answer what PF is *(it's your money, not a deduction)*
- [ ] `[R]` Build a monthly budget from take-home, not CTC
- [ ] `[S]` Find the one line on the slip that's actually savings → +20 MS
</details>

<details><summary><b>Ch 2 — "Deposit, Brokerage, Rent"</b> · one-time vs recurring</summary>

- [ ] `[R]` Pay a deposit + brokerage + first month's rent *(3 months up front)*
- [ ] `[R]` Keep rent burden under 40% of take-home
- [ ] `[R]` Start the education-loan EMI from §6.8, if you took one
- [ ] `[S]` Negotiate the rent down by ₹1,000 *(dialogue skill-check)* → +25 MS
</details>

<details><summary><b>Ch 3 — "The 50-30-20 Argument"</b> · frameworks are tools, not laws</summary>

- [ ] `[R]` Hear Fin's proposal and accept or reject it *(choice)*
- [ ] `[R]` Run *your* split for 3 months, whichever you chose
- [ ] `[R]` Compare outcomes at month 3
- [ ] `[S]` Beat 50-30-20 with your own rule → +40 MS
</details>

<details><summary><b>Ch 4 — "The Card With Free Points"</b> · revolving credit</summary>

A pre-approved credit card arrives. Used well: +Standing, cashback. Used badly: ~42% annualised, with the interest accruing daily on the statement in front of you.

- [ ] `[R]` Activate the card
- [ ] `[R]` Pay the statement in full, on time, 3 months running *(streak)*
- [ ] `[R]` Watch the revolving-interest simulator once
- [ ] `[S]` 12 months, never revolve → credit score +80, +50 MS
- [ ] `failIf` revolve a balance 2 months → **✗ "Paid ₹4,180 for ₹12,000 of shopping"**, credit score −60
</details>

<details><summary><b>Ch 5 — "Two Rupees a Day"</b> · transferring catastrophic risk</summary>

- [ ] `[R]` Get a term-insurance quote (₹1 Cr for ~₹950/mo at 24)
- [ ] `[R]` Get a health quote (₹10L floater, ~₹1,100/mo solo)
- [ ] `[R]` Decide: buy both / one / neither *(choice — this is the setup for Ch 7)*
- [ ] `[S]` Read the room-rent sub-limit clause before buying → +30 MS
</details>

<details><summary><b>Ch 6 — "Your First Real Order"</b> · order types, cost of churning</summary>

- [ ] `[R]` Place a market order and see the fee breakdown
- [ ] `[R]` Place a limit order that does **not** fill → **Order Desk II**
- [ ] `[R]` Set a stop-loss and let it trigger → **Order Desk III**
- [ ] `[R]` Try to re-trade unsettled proceeds and get refused *(T+1)*
- [ ] `[S]` Keep one act's total fees under 0.5% of turnover → +40 MS
</details>

<details><summary><b>Ch 7 — "The Hospital Bill"</b> · why Ch 5 mattered</summary>

Scripted ₹1.8L medical event. Insured: ₹15,000 out of pocket. Uninsured: it eats the portfolio, and the panic-sell fee compounds the damage.

- [ ] `[R]` Handle the bill
- [ ] `[R]` If insured — file the claim, choose cashless vs reimbursement
- [ ] `[R]` Read the debrief comparing both branches with your real numbers
- [ ] `[S]` Cover it without selling a single investment → +60 MS
</details>

<details><summary><b>Ch 8 — "The Layoff"</b> · job risk is a financial risk</summary>

A recession regime hits and your employer cuts 15%.

- [ ] `[R]` Survive 3 months *(emergency fund + Standing + skills decide how)*
- [ ] `[R]` Earn a certification or interview elsewhere
- [ ] `[R]` Land a new role or return to the old one
- [ ] `[S]` Switch jobs for a ≥ 25% raise → +50 MS
- [ ] `failIf` cash < 1 month of expenses → **✗ "Forced sale at the bottom"**, and the Debrief prices it
</details>

**Milestone.** The recession decision: sell everything / hold / keep SIP-ing. Fin then replays the next 12 sim months under all three, using the market that actually happened.

**Debrief.** Savings rate · portfolio vs FINDEX · total fees · insurance ROI · credit score trajectory · net worth at 26 vs the boring-index counterfactual.

---

### Act 4 — "People Who Depend On You" · Age 27–40 · Provider

**Setting.** A partner, possibly children, ageing parents. Money stops being about you, and every new dependent is a fixed monthly line you cannot cancel. This act's spine is **the largest financial decision most people ever make**, and the education engine from §6 returns with your child as the student and *you* setting the allowance.

| Newly unlocked | Notes |
|---|---|
| Home loan + EMI, owned flat + upgrades, dependents, child's education goal, senior health cover, goal-based investing, business ownership (a real storefront on the street), tax planning, shorting & margin (MS ≥ 80 + explicit warning) | Rent stops being an option once you buy — illiquidity is the point |

<details><summary><b>Ch 1 — "Rent Forever vs 20 Years of EMI"</b> · the honest rent-vs-buy maths</summary>

The game must **not** pretend buying always wins. Rent + invest the difference genuinely wins in some of its own scenarios, and the calculator shows that.

- [ ] `[R]` Run the comparison with your real numbers (rent ₹18,000 vs EMI ₹38,540 + maintenance)
- [ ] `[R]` Model both over 20 years, including the invested difference
- [ ] `[R]` Decide: buy / keep renting *(choice — both are valid completions)*
- [ ] `[S]` Correctly predict which one wins in your own scenario before running it → +50 MS
</details>

<details><summary><b>Ch 2 — "Down Payment"</b> · the sticker price is never the price</summary>

A ₹55L flat needs ₹18.85L in cash: ₹11L down (20%) + ₹3.85L registration and stamp duty (7%) + ₹4L interiors.

- [ ] `[R]` Accumulate the full ₹18.85L — not just the down payment
- [ ] `[R]` Itemise every non-loan cost before applying
- [ ] `[R]` Get the loan sanctioned *(rate depends on Standing: 8.4% at 800+, 9.6% at 650)*
- [ ] `[R]` See the total-interest screen: **₹44L borrowed, ₹92.5L repaid, ₹48.5L of it interest**
- [ ] `[S]` Improve your credit score by 40 before applying and bank the lower rate → +60 MS
- [ ] `[S]` Keep EMI ≤ 35% of take-home → +40 MS
</details>

<details><summary><b>Ch 3 — "Three Goals, One Salary"</b> · horizon determines risk capacity</summary>

Child's education (15 yrs, ₹25L), retirement (25 yrs), a car (3 yrs). Same salary.

- [ ] `[R]` Set all three goals with target, date and monthly contribution
- [ ] `[R]` Assign each goal an asset mix appropriate to its horizon
- [ ] `[R]` See both projections for the education goal: ₹5,600/mo at 11% vs ₹9,800/mo at 6%
- [ ] `[R]` Fund all three for 6 consecutive months *(streak)*
- [ ] `[S]` Rebalance once when a goal drifts >10% off its mix → +40 MS
- [ ] `failIf` the 3-year car goal is in high-risk assets during a drawdown → **✗ "Wrong asset, wrong horizon"**
</details>

<details><summary><b>Ch 4 — "The Parent Ward"</b> · dependents multiply risk</summary>

A health event for an ageing parent. Senior cover costs ₹3,200/mo and has a 2-year pre-existing waiting period — so buying it *today* doesn't help today.

- [ ] `[R]` Add your parents as dependents (₹8,000/mo support)
- [ ] `[R]` Handle the health event
- [ ] `[R]` Discover the waiting-period clause *(the fine-print lesson)*
- [ ] `[R]` Decide: senior cover / self-insure with a dedicated fund *(choice)*
- [ ] `[S]` Have cover already in force when the event lands → +70 MS
</details>

<details><summary><b>Ch 5 — "The Deepfake Ad"</b> · the hardest scam in the game</summary>

A video of a famous investor promising 30% monthly, targeted at you by name, arriving the week your goals look underfunded.

- [ ] `[R]` Verify through the official channel rather than the link
- [ ] `[R]` Refuse to transfer *(hard-fail: acting costs 25% of liquid net worth)*
- [ ] `[R]` Report it → +Standing
- [ ] `[S]` Spot it with the Credibility Scanner off → +80 MS
</details>

<details><summary><b>Ch 6 — "Your Own Shop"</b> · business income ≠ salary</summary>

Buy a storefront that physically appears on the street with your signboard. Three types, real P&L, and **it can fail.**

| Type | Capex | Working capital | Monthly margin | Seasonality | Failure risk/yr |
|---|---|---|---|---|---|
| Café | ₹12L | ₹1.5L | 8–14% of revenue | festival peaks | 18% |
| Tuition centre | ₹3L | ₹40,000 | 25–35% | exam-season peaks | 9% |
| Online store | ₹1.5L | ₹80,000 | 5–12% | sale-season peaks | 27% |

- [ ] `[R]` Choose a business and fund it **without touching the education or retirement goals**
- [ ] `[R]` Survive 6 months of operations
- [ ] `[R]` Run one month where revenue < fixed costs and cover it from working capital
- [ ] `[R]` Read a P&L and separate profit from cash flow
- [ ] `[S]` Reach ₹50,000/mo in business income → +80 MS
- [ ] `failIf` working capital hits ₹0 → **✗ "Profitable but insolvent"** — the single most valuable business lesson in the act
</details>

<details><summary><b>Ch 7 — "The Tax Return"</b> · legal planning, not evasion</summary>

- [ ] `[R]` Choose old vs new regime with your actual numbers
- [ ] `[R]` Use 80C (₹1.5L), 80D and HRA correctly
- [ ] `[R]` File and receive the refund
- [ ] `[R]` Reject one "tax-saving" product that's a bad investment wearing a deduction as a disguise
- [ ] `[S]` Legally reduce your liability by ≥ ₹40,000 → +50 MS
</details>

<details><summary><b>Ch 8 — "The Market Crash"</b> · sequence risk, behaviour beats analysis</summary>

A −38% index drawdown over 6 sim months, with your dependents' goals visible on screen the whole time.

- [ ] `[R]` Make a monthly decision for 6 months: keep SIP / pause / sell / increase
- [ ] `[R]` Keep the emergency fund intact throughout
- [ ] `[R]` Keep paying every EMI on time *(a default here wrecks Standing for years)*
- [ ] `[R]` Read the four-branch replay
- [ ] `[S]` Increase your SIP during the drawdown → +100 MS, the act's largest award
- [ ] `failIf` sell > 50% of equity at the bottom → **✗ "Realised the loss"**, priced exactly in the Debrief
</details>

<details><summary><b>🎓 Your child's education (Act 4, reuses the §6 engine)</b></summary>

The full symmetry: the term loop, report cards and allowance system return — now you're the parent setting the allowance, and your child's school tier depends on your income and choices.

- [ ] `[R]` Choose a school tier you can actually sustain for 12 years
- [ ] `[R]` Set your child's allowance and revise it on a report card
- [ ] `[R]` Fund the education goal to 40% of target
- [ ] `[S]` Make the allowance performance-linked and watch them respond → +60 MS *(you are now running Ch 5 of §6.5 on someone else)*
</details>

**Milestone — the Freedom Number.** The game computes the corpus at which work becomes optional, from *your* real expenses, and asks you to commit to a target date.

**Debrief.** Net worth at 40 · home equity vs interest paid · goals funded % · business contribution · insurance claims paid vs premiums · credit score · and the counterfactual: what a plain FINDEX SIP of the same monthly amount would have produced.

**Act 4 failure states, all recoverable:** EMI default → Standing collapse → later loans repriced or refused; uninsured medical event → portfolio wipeout → goals reset with a longer horizon; business insolvency → debt at 14% and a Ch 6 retry at smaller scale.

---

### Act 5 — "The Freedom Number" · Age 40+ · *(outline only)*

Retirement corpus and drawdown, passive vs active income, inflation over decades, estate basics, and the closing beat: **an NPC teenager asks you for money advice and you become the guide** — you hand your Fin unit on, and it opens a new case file with your name in it.

---

## 8. Jobs & careers per stage

Replacing the tap-to-earn placeholder with a server-authoritative job system: gigs → part-time → careers.

### 8.1 Gigs (Act 1+) — one-off, no commitment

| Gig | Pay | Slots | Mini-game | Teaches |
|---|---|---|---|---|
| Dog walking | ₹150–300 | 1 | 3-waypoint route in the city | you set your rate |
| Tutoring juniors | ₹200–500 | 1 | 3 quick questions | skills pay more |
| Flyer / newspaper round | ₹120 | 1 | timed delivery route | wage vs effort |
| Car wash / lawn | ₹200 | 1 | tap-rhythm | — |
| Market stall help | ₹250 | 2 | haggling dialogue | negotiation |
| Pet / babysitting | ₹400 | 3 | random-event handling | risk premium |

**Pricing is player-set** against a hidden demand curve — price too high, nobody hires you. One mechanic, and it teaches labour markets better than any quiz.

### 8.2 Part-time & freelance (Act 2+)

| Job | Requirement | Pay | Wellbeing | Notes |
|---|---|---|---|---|
| Café barista | 16+ | ₹8,000/mo | −8/shift | fixed shifts clash with classes |
| Retail assistant | 16+ | ₹9,000/mo | −8 | weekend-heavy |
| Delivery rider | scooter owned | ₹12,000/mo | −12 | capex before income |
| Campus TA | grades ≥ B | ₹6,000/mo | −4 | best Wellbeing:₹ ratio — gated on grades, which is the point |
| Freelance design/code | Skill ≥ 2 | ₹3,000–20,000/project | −10 | lumpy; clients ghost you |
| Internship | CGPA ≥ 7.0 | ₹15,000/mo | −10 | converts to a job offer |

### 8.3 Careers (Act 3+)

Four tracks × 5 ranks: **Tech**, **Finance/Analyst**, **Sales**, **Public sector/Teaching** (lower pay, higher stability + pension — a genuine trade-off, not a trap).

| Mechanic | Design |
|---|---|
| Interview | skill-check: Education + Skill + Money Sense + Wellbeing vs difficulty. Failure is normal and repeatable |
| Salary | `base(track, rank) × (0.9 + performance)` — **never a function of quiz XP again** |
| Appraisal | every 12 sim months from shifts, projects, Wellbeing → 3–15% or nothing |
| Promotion | performance + tenure + a certification from the Quiz Hall |
| Job switch | +20–35% jump, resets tenure, risks a bad-culture roll |
| Layoff | probability rises with the market regime; severance = f(tenure) |
| Burnout | Wellbeing < 20 for 3 months → forced unpaid leave |

---

## 9. Housing — and how it drives the meters

### 9.1 The tiers

| Tier | Stage | Up-front | Monthly | Constraints |
|---|---|---|---|---|
| **Parents' home** | 1 | — | ₹0 (chores: 2 slots/wk) | curfew 21:00, allowance-capped, parents see your report card |
| **College hostel** | 2 | ₹5,000 deposit | ₹8,000 (rent + mess) | roommate events, variable mess quality |
| **Shared PG / flat** | 2–3 | 2 mo deposit + brokerage | ₹9,000 split | roommate can default on their half |
| **Solo 1BHK** | 3 | 3 mo deposit + brokerage | ₹18,000 + utilities | rent +8%/yr, lease can end |
| **Owned 2BHK** | 4 | ₹18.85L all-in | EMI ₹38,540 + maintenance | 20-year commitment, illiquid |

### 9.2 Upgrades — every buff carries a bill

| Upgrade | Cost | Meter effect | Running cost |
|---|---|---|---|
| Study desk + chair | ₹12,000 | **study efficiency ×1.15**, +10% MS gain | — |
| Air conditioner | ₹35,000 | **Happiness +6** in summer | +₹1,400/mo |
| Solar panels | ₹90,000 | — | **−₹1,200/mo** (payback 6.2 yrs, shown) |
| Home gym | ₹40,000 | **Energy +4/night**, illness odds −30% | — |
| Better locks / safe | ₹8,000 | blocks theft events | — |
| Home insurance | — | covers repair events | ₹800/mo |
| Good mattress | ₹18,000 | **Energy +3/night** | — |

### 9.3 Housing → meters (the coupling you asked for)

Housing is not a cosmetic tier. It is the largest single input to Wellbeing, and Wellbeing multiplies study efficiency and work performance — so where you live quietly sets how well you learn and earn.

| Tier | Energy regen/night | Happiness base | Study mult | Privacy (gig slots/day) | Standing |
|---|---|---|---|---|---|
| Parents' home | **+12** (cooked food, care) | +4 (family) | **×0.9** (noisy, siblings) | 1 (curfew) | +0 |
| College hostel | +8 (mess quality ±3) | +6 (peers) | **×1.15** (library, study culture) | 2 | +2 |
| Shared PG/flat | +6 | +2 (roommate friction) | ×1.0 | 3 | +3 |
| Solo 1BHK | +5 (no cooked food unless you spend) | −2 (**loneliness**, offset by leisure slots) | ×1.1 | 5 (WFH) | +5 |
| Owned 2BHK | **+10** (stability) | **+10** (ownership) | **×1.2** | 5 | **+12** |

**Rent-burden stress** — the affordability rule, made physical:

| (Rent + EMI) ÷ take-home | Effect |
|---|---|
| < 25% | **Happiness +2/mo** (breathing room) |
| 25–40% | neutral |
| 40–50% | **Happiness −4/mo**, Standing −1/quarter |
| > 50% | **Happiness −8/mo**, Standing −2/quarter, one forced-choice event per quarter |

**And the loop closes:**

```mermaid
flowchart LR
  H["🏠 Housing tier<br/>+ upgrades"] -->|"Energy, Happiness"| W["❤️ Wellbeing"]
  RB["Rent burden %"] -->|"Happiness"| W
  W -->|"study efficiency<br/>0.4 + 0.6 × W"| E["🎓 Grades / CGPA"]
  W -->|"work performance"| C["💼 Appraisal, salary"]
  E -->|"allowance, scholarship,<br/>salary band"| M["💰 Money"]
  C --> M
  M -->|"affords a better tier"| H
  M --> RB
```

Cheap housing early is genuinely correct — it frees money. But the same choice suppresses study efficiency and Happiness, so the optimum is not "always cheapest," and the player has to actually weigh it. That is the loop that makes housing a decision rather than a purchase.

---

## 10. The stock market overhaul

Today: one GBM step per asset per day, no news, no orders, no fundamentals. Target: **a market you can reason about and be wrong about.**

### 10.1 The engine — server-authoritative, globally shared, deterministic

One market for everyone, seeded by `(MARKET_SEED, simTimestamp)` — which preserves the project's determinism goal *and* fixes the N-users-N-ticks bug. Personal life events stay seeded per user.

Per asset, per 5-minute candle:

```
Δlog(P) = ( μ_base + μ_regime + β_market·F_market + β_sector·F_sector + μ_news ) · Δt
          + σ_eff · √Δt · Z
          + Σ jumps
```

| Component | Purpose | What the player learns |
|---|---|---|
| `μ_base` | per-company drift (already in `Asset.drift`) | some businesses genuinely grow |
| **Regime** (Markov: Bull→Neutral→Bear→Crisis, sticky) | market-wide cycles | cycles exist; timing them is hard |
| **Market factor** | one common shock via `β` | diversifying across stocks doesn't remove market risk |
| **Sector factor** | tech/energy/pharma/FMCG move together | sector concentration is hidden concentration |
| **News drift + jumps** | §10.3 | information moves prices |
| **Mean reversion** (bonds, gold, stablecoin) | Ornstein–Uhlenbeck instead of GBM | not everything behaves like a stock |
| **Quarterly earnings** | surprise vs consensus, gap on open | fundamentals eventually matter |
| **Circuit limits** | ±10% per stock/day, ±15% index halt | real markets have brakes |

**FINDEX-50**, a cap-weighted index of all listed companies, is the benchmark in every debrief and is itself buyable. The line *"your portfolio vs the index you could have bought and ignored"* is the most valuable teaching artefact in the app.

### 10.2 Fundamentals — so it isn't a slot machine

Quarterly research card per company: revenue, profit, EPS, P/E, dividend yield, debt/equity, sector, a 3-line business description, a management-quality tag, and 5 quarters of history. Cheap to generate, and it converts the market from pattern-guessing into reasoning. Without it, no charting UI makes this a *simulator*.

### 10.3 The news system — where judgment is taught

A news item is **not** a price change. It is a *claim* with a hidden truth value and a delayed, partial realisation.

```mermaid
flowchart TD
  N["News drops<br/>(headline + source + claimed direction)"] --> R["Immediate partial move<br/>(simulated traders react: 20-40%)"]
  R --> D{"Hidden<br/>truth value"}
  D -->|TRUE| T["Full move realises<br/>over 1-3 sessions"]
  D -->|FALSE| F["Reverts and overshoots down<br/>(the pump collapses)"]
  D -->|STALE| S["Already priced in —<br/>almost nothing happens"]
  D -->|PARTIAL| P["Half the claimed move"]
  T --> V["VERDICT badge<br/>attached to the item"]
  F --> V
  S --> V
  P --> V
  V --> L["Source accuracy ledger updates<br/>→ player learns who to trust"]
```

| Source | Reliability | Flavour |
|---|---|---|
| Exchange filing | ~100% | dry, official, boring — and always right |
| Wire service | ~90% | fast, occasionally corrected later |
| Business daily | ~80% | good, sensational headline vs mild body |
| Analyst note | ~55% | confident, jargon-dressed, coin-flip |
| Finfluencer / Telegram | ~30% | urgent, emoji-heavy, often an engineered pump |
| Anonymous DM | ~10% | "sure-shot", usually a scam (§11) |

**Why it teaches:** nobody is quizzed on "is this a scam." They lose money acting on a finfluencer three times, then find in the Source Ledger that the channel has been right 4 times in 15. Inductive learning from repeated realistic decisions with feedback — which is what the phishing-game literature (`What.Hack`, `PickMail`) finds actually works.

**Anti-frustration guards:** unreliable sources are *sometimes* right (or the pattern becomes trivial), official filings are always right (so effort pays), and Fin offers a dismissible one-line post-mortem after each resolution.

### 10.4 Trading UX — "FinCraft Exchange" (full-screen)

The current 258-line side panel can't hold this. Tabs: **Watchlist · Chart & Trade · Orders · Portfolio · News · Research · Learn.**

| Order | Gate | Teaches |
|---|---|---|
| Market | — | slippage exists |
| Limit | MS ≥ 25 | patience; orders that never fill |
| Stop-loss | MS ≥ 40 | pre-committing to an exit |
| Bracket | MS ≥ 60 | planning a trade before entering |
| GTT / recurring SIP | MS ≥ 30 | automation beats willpower |
| Short / margin | Act 4 + MS ≥ 80 + warning screen | asymmetric loss *(optional)* |
| Options | — | **do not build.** Explainer module only |

**Frictions that teach**, all features rather than annoyances: ₹20-or-0.03% brokerage, sell-side transaction tax, GST on fees, T+1 settlement, market hours, circuit halts, the existing panic-sell fee. And on every order preview: *"you'll pay ₹63 in costs on a ₹5,000 trade."*

---

## 11. The Inbox: scams, tips and judgment training

A phone app in the HUD with an unread badge. Every message needs a decision, and **doing nothing is a decision** (bill reminders expire).

### 11.1 Message types

**Legit:** salary credit, bank statement, bill due, SIP executed, order filled, job offer, friend/family, Fin, filing digest, insurance renewal.
**Hostile:** the 12 archetypes below.
**Ambiguous on purpose:** a real bank alert that looks alarming; a genuine promo that looks like bait; a real refund. **False positives must cost something**, or the game teaches "distrust everything," which is not literacy.

### 11.2 Scam archetypes (grounded in documented Indian patterns)

| # | Archetype | Hook | Red flags |
|---|---|---|---|
| 1 | Telegram tip channel | "Multibagger SME, 3× in 2 weeks" | guaranteed returns, urgency, unregistered |
| 2 | Fake registered adviser | quotes a plausible registration number | doesn't verify in the in-game registry |
| 3 | Advance IPO allotment | "pay ₹5,000, guaranteed allotment" | allotment can't be bought |
| 4 | Crypto doubling | "send 1 COINX, get 2 back" | impossible arithmetic, anonymous |
| 5 | Instant loan app | approval with an up-front "processing fee" | fee before disbursal |
| 6 | KYC expiry | "account blocked in 24h, click here" | lookalike domain, threat + deadline |
| 7 | OTP / CVV request | "bank verification" | **no one legitimate ever asks** |
| 8 | Refund overpayment | "we sent ₹5,000 extra, return it" | manufactured urgency |
| 9 | Job with security deposit | "confirm your seat with ₹3,000" | employers don't charge |
| 10 | Ponzi / chit fund | "2% monthly, my uncle's been paid for years" | returns paid from new members |
| 11 | Deepfake endorsement | video of a famous investor | verify via official channel |
| 12 | QR "receive money" | "scan to receive ₹5,000" | scanning sends, never receives |

### 11.3 The triage mechanic

Four actions: **Act · Ignore · Report · Verify.**

**Verify is the habit the game exists to build.** It costs 10 sim-minutes and opens real tools: the adviser registry, sender-domain inspection, the number on the back of your card, the Source Ledger. It is always available and always the right instinct — and it's rewarded even when the message turns out to be genuine.

**Scam Radar** = precision and recall over the last 30 messages, shown as two bars: *"caught 9 of 11 scams · flagged 2 real messages by mistake."* Correct calls pay Money Sense and Standing; acting on a scam costs money, and a data leak freezes bank access for 3 sim days — a consequence that isn't only cash. Over-reporting costs a little Standing.

**No age fork.** With the audience narrowed to 13–18 (§16.1) all twelve archetypes ship at full strength with real consequences, which is the only way the lesson lands. The 13–14 bracket keeps the existing parental-consent path; the content is not softened.

---

## 12. Taking advantage of the 3D city

The city is currently a beautiful lobby with nine doors. Ranked by payoff per unit of effort:

### Tier A — high payoff, low cost (build these)

1. **Fin leads you there.** Breadcrumb arrows + Fin drifting ahead. Reuses `BuildingCompass` + `nearestRoadTile()`. Tapping an objective (§5.4) drops the waypoint.
2. **Location-locked actions.** No opening an FD from a menu — you walk to the Bank. Interviews at the office, demat at the Exchange, fees at the college office, scholarship forms in person. One `playerPosition` check turns walking from filler into the game's verb.
3. **Street encounters, per district, on cooldown.** ₹50 on the pavement · a friend asking for a loan · a 40%-off billboard while you're saving · a three-card trickster · a free-gift data-harvest kiosk · a fake charity · a skimmed ATM · a pickpocket **whose loss scales with cash carried** (the most direct possible lesson in keeping money in the bank).
4. **Newsstand vs Tip Guy.** ₹10 for the business daily (reliable, slow) or free "sure-shot tips" in the alley (fast, wrong). Two locations that embody the entire information-quality lesson.
5. **The Exchange facade ticker.** `BuildingExtras.tsx` already has a `ticker` extra on the Stock Market — wire it to live FINDEX. Free flavour, real information.
6. **Your home changes with your tier** (§9), including spawn point, commute distance and encounter table.
7. **The school and college as real buildings** you attend — attendance is walking there, which makes skipping class a physical choice, not a checkbox.

### Tier B — strong, moderate cost

8. **Transport economy.** Walk (free, slow) → bus pass (₹800/mo) → auto (₹40/trip) → scooter (₹90,000 + fuel + insurance + service) → car (EMI + fuel + parking). Makes capex-vs-opex physical, and gives the Dealership a reason to exist — *charging real money*, which it currently doesn't.
9. **Day/night + business hours.** Market 09:15–15:30, bank closes at 4, shops at 9, night gigs pay more but cost Energy.
10. **Physical job mini-games** — delivery routes, flyer runs, dog-walk waypoints. Waypoint checks with timers on the movement system you already have.
11. **Districts with rent tiers.** The industrial/commercial/residential blocks already exist; price them differently.
12. **Two friend NPCs and a rival.** One overspends visibly (new phone, invisible debt), one saves quietly, a rival trader whose portfolio you can see. Social proof is how teenagers actually learn money habits — put it in the world, not a menu.

### Tier C — cut first

13. Businesses you own appear on the street with your signboard.
14. Knowledge tokens hidden around the map.
15. A bulletin board at the plaza as a physical quest hub.
16. Festival events with a spending-temptation spike.

---

## 13. Data model changes

All additive — new collections, no destructive migrations (§14.3).

```
StoryProgress    userId, act, chapter, age, completedBeats[], flags{}, timeSkips[]
Chapter/Quest    id, act, index, title, objectiveIds[], prerequisites[], milestone?
ObjectiveDef     (content, in packages/shared — not a DB collection)
ObjectiveProgress userId, objectiveId, state, progress{}, completedAt, rewardPaid
                  @@unique([userId, objectiveId])          ← idempotent payouts
ChecklistState   userId, groupId, collapsed, showCompleted  ← panel preferences

Education        userId, stage, stream, institution, tier, cgpa, feesAnnual
Term             userId, index, startedAt, endedAt, percentage, rank, closed
SubjectState     userId, termId, subject, mastery, attendance, grade, examScore
Scholarship      userId, kind, awardPct, stipend, awardedFor, renewalCgpa, active
Slot             userId, weekIndex, dayIndex, slotIndex, kind, subjectId?, jobId?

JobDef/Job       track, rank, title, baseSalary, requirements{}, wellbeingCost
Employment       userId, jobId, rank, performance, tenure, shifts, salary
Skill            userId, name, level, xp
Certification    userId, name, earnedAt

Housing          userId, tier, buildingId, rent, deposit, upgrades[], leaseEnd
Loan             userId, kind, principal, rate, tenure, emi, outstanding,
                 paymentsMade, missedPayments
Bill             userId, kind, amount, dueDate, paid, autopay, recurrence
Insurance        userId, kind, premium, cover, active, waitingPeriodEnds, claims[]
Dependent        userId, kind, name, monthlySupport, educationGoalId?
Goal             userId, name, target, targetDate, monthly, assetMix, funded
Business         userId, kind, capex, workingCapital, monthlyPnL[], solvent

MarketClock      simTime, session, regime, regimeSince, findexValue
Fundamentals     assetId, quarter, revenue, profit, eps, pe, divYield, debtEquity
NewsItem         headline, body, source, sourceTier, tickers[], claimedDirection,
                 claimedMagnitude, truth, effect{}, publishedAt, resolvesAt, verdict
SourceStats      userId, source, seen, correct
InboxMessage     userId, kind, sender, subject, body, scamArchetype?, isScam,
                 actions[], resolution, readAt
Order            userId, assetId, side, type, qty, limitPrice, stopPrice, status,
                 filledQty, avgFillPrice, fees{}, placedAt, settledAt
Meters           userId, energy, health, happiness, standing, creditScore,
                 moneySense, scamRadar{precision, recall}
```

**Changes to existing models:** `Asset` gains `unlockStage`, `sector`, `betaMarket`, `betaSector`, `requiresDemat`; `GameState` splits `monthlyIncome` into `salaryIncome` + `passiveIncome`; `BuildingConfig` swaps `minLevel` for `minStage` + `requires[]`. All keep compatibility shims (§14.3).

**Content lives as typed data, not code:** `packages/shared/src/story/{acts,objectives,scams,news-templates,jobs,housing,subjects}.ts`. The story stays writable without touching engine code, and it's reviewable in your report.

**Where Gemini fits:** quiz and exam generation (already working), and *pre-generating* news-headline flavour text into a reviewed content pack offline. **Not** in the live loop for story branching or price-moving news — latency, cost, non-determinism and unreviewed content aimed at minors are all bad trades. A rule-based generator over authored templates is more controllable and more defensible in a viva.

---

## 14. Implementation plan — and how we avoid breaking the app

### 14.1 The build sequence

Weeks 1–8 are the MVP agreed in v1.1; weeks 9–15 add Acts 3–4. Something demoable at the end of every week.

| Wk | Work | Demoable |
|---|---|---|
| **1** | **Phase 0.** Server-authoritative Job Center / Style Studio / Dealership / daily reward; seed all asset classes with `unlockStage`; single progression module; fix the per-user market tick; ₹ money layer; Demo Mode clock; split the README; first tests | "Nothing in this game is fake any more" |
| **2** | **Objective Ledger** (§5): `ObjectiveDef` types, evaluator on the domain-event bus, `ObjectiveProgress`, `/api/objectives/*`, `ObjectivePanel.tsx` with checkboxes, strike-through, per-group collapse | The checklist works end to end on 3 hand-written objectives |
| **3** | Story engine (`StoryProgress`, chapters, milestones); 6-meter status bar with contributor breakdown; Fin drone + `DialogueOverlay` | Fin gives a quest, the panel tracks it, the act advances |
| **4** | **Education engine** (§6): subjects, mastery formula, attendance, slot scheduler, exams on the existing quiz engine, report card, allowance revision | A term plays start to finish and changes your allowance |
| **5** | **Act 1 authored end to end** — 7 chapters, all objectives, board exam milestone, Debrief | **A complete, polished playable act.** Your safety build |
| **6** | Life-stage gating replacing `minLevel`; housing tiers 1–2 with the meter coupling (§9.3); gigs + part-time + rent/mess bills | Act 1 → Act 2 transition with a time skip |
| **7** | **Market engine** (§10.1–10.2): regimes, factors, mean reversion, earnings, circuits, FINDEX-50, candles, fundamentals | A market worth looking at instead of a random walk |
| **8** | Order engine (market/limit/stop) with fees, T+1, rejections; Exchange terminal; portfolio analytics vs FINDEX | Real trading with real costs |
| **9** | **News + Inbox** (§10.3, §11): news generator, delayed partial resolution, verdicts, Source Ledger, 12 archetypes, Verify tools, Scam Radar | **The judgment loop — the original contribution** |
| **10** | **Act 2 authored** including scholarships and the §6.8 money chain; Tier-A city features | The full loop, twice over |
| **11–12** | Careers, credit card, insurance, housing tiers 3–4, tax; **Act 3 authored** | Act 3 playable |
| **13–14** | Home loan + EMI, dependents, goals, business, child's education reusing §6; **Act 4 authored** | Act 4 playable |
| **15** | Debriefs, analytics, accessibility, perf pass, test coverage, capstone write-up | Ship |

**Guardrails.** Week 5 must not slip — a finished Act 1 de-risks the engine and guarantees a demo. If weeks 7–8 overrun, cut Act 2 content before cutting the news system. Acts 3–4 are explicitly the second half; if the calendar tightens, they compress to Act 3 only, and Act 4 becomes roadmap.

### 14.2 Layering — where code goes

```
packages/shared      content + types only. Story, objectives, subjects, scams,
                     jobs, housing tables. No I/O, no Prisma. Importable by all.
packages/simulation   pure engines: market step, regime chain, mastery formula,
                     objective evaluator, level/meter maths. Pure functions,
                     no DB. ← this is where the tests concentrate
apps/api             HTTP + orchestration only. Loads state, calls engines,
                     writes through recordTransaction(), emits DomainEvents.
apps/worker          the clocks. Market ticks, calendar rollovers, bill runs,
                     news resolution, SIP execution.
apps/web             presentation. Zustand stores mirror server state; no
                     game rules in the client, ever.
```

**The invariant that fixes the current class of bugs:** the client never decides an outcome. It renders state and posts intents. Every reward, every objective completion, every price is server-computed. That single rule is what the Job Center, Style Studio, Dealership and daily-reward bugs all violate, and it's why Phase 0 comes first.

### 14.3 Not breaking the app — the migration strategy

You asked for this done like a senior dev would. Concretely:

**1. Additive schema only.** Mongo, so new collections cost nothing and no existing document is rewritten. No field is deleted in this project; superseded fields are marked `@deprecated` in a comment and left in place until nothing reads them.

**2. Feature flags per system.** `FEATURE_STORY`, `FEATURE_EDUCATION`, `FEATURE_MARKET_V2`, `FEATURE_INBOX` — each defaulting **off**. The existing app keeps running exactly as it does today with all flags off, which means `main` is always demoable even mid-refactor. Turn one on per week, in the week it's finished.

**3. Compatibility shims for the two gating refactors.**

```ts
// Resolves either schema. Deleted once every record has minStage.
export function isBuildingUnlocked(b: BuildingConfig, p: PlayerState) {
  if (b.minStage != null) return p.stage >= b.minStage && hasAll(p, b.requires);
  return p.level >= (b.minLevel ?? 1);        // legacy path, still correct
}
```

Same for `Asset.unlockStage` vs `unlockLevel`. Both fields are written during the transition, reads prefer the new one — standard dual-write, and it means the refactor can land in pieces instead of one risky commit.

**4. Backfill, idempotent and re-runnable.** `packages/database/scripts/backfill-story.ts` places every existing user at the act matching their current level (L1–3 → Act 1 ch 1, L4–6 → Act 2, L7+ → Act 3), seeds `Meters` from their `GameState`, and creates `ObjectiveProgress` rows as `complete` for anything their history already satisfies — so an existing save doesn't open to 40 unchecked boxes it has already earned. Guarded by a `migrationVersion` field; running it twice is a no-op.

**5. Keep `level` alive during the transition.** `GameState.level` keeps being written from Money Sense so `GameHUD`, `/classic`, the shop and the parent dashboard don't break on day one. It stops gating anything, but it stops *existing* only after the last reader is migrated.

**6. Tests before each cutover.** Minimum bar per phase, and this is also the cheapest way to close the "no tests at all" gap in your report:

| Phase | Tests that must pass first |
|---|---|
| 0 | ledger conservation (sum of transactions == cash), GBM determinism from a fixed seed, no negative balances |
| 2 | one test per `ObjectiveDef` type; idempotent payout under duplicate events; every `MetricPath` resolves |
| 4 | mastery formula boundaries, attendance bar, exam scoring, allowance table |
| 7 | market determinism from `(seed, simTime)`; regime transitions sum to 1; circuit limits hold |
| 8 | order state machine (place → partial → fill → settle → reject); fee arithmetic to the paisa |
| 9 | news resolution timing; verdicts match truth values; Scam Radar precision/recall maths |

**7. `/classic` is frozen, not deleted.** It keeps working against the legacy fields. Nothing new routes through it. Deleting it mid-project is unnecessary risk for zero gain.

**8. One PR per phase**, each independently revertible, each leaving `main` green and demoable. Flags make that genuinely true rather than aspirational.

---

## 15. What is realistic and what is not

### ✅ Realistic — build it

- **The Objective Ledger.** Declarative descriptors + an event-driven evaluator is a well-understood pattern. ~500 lines of engine, and it makes every other system legible.
- **The Education engine.** A scheduler, a mastery formula and a report card. Arithmetic and state. Reuses your existing quiz engine for exams, and Act 4 reuses the whole thing for your child — it pays for itself twice.
- Story acts as data + a quest engine. Bookkeeping, not AI.
- Fin: follower drone + dialogue overlay + phone messages. Cheaper than a humanoid NPC — no walk cycle, no pathfinding.
- 6-meter status bar with contributor breakdowns.
- Housing tiers with meter coupling, rent burden, upgrades with running costs.
- Jobs, shifts, appraisals, promotions, layoffs.
- The market engine: regimes + factors + sectors + jumps + earnings + circuits. ~600 lines on top of your existing `gbm.ts`.
- Order engine with limit/stop, fees, T+1. **No matching engine needed** — fill against the simulated price.
- News with hidden truth values, delayed realisation, verdicts, source ledger. **The most original part of the project, and very buildable.**
- Inbox with 12 archetypes and Verify tools. Content-heavy, code-light.
- Portfolio analytics vs FINDEX.
- Tier-A city features.

### ⚠️ Possible but scope-hungry — only if ahead

- **Act 5.** Acts 1–4 are a complete arc.
- **Business ownership with real P&L.** Effectively a second game. Keep it to 3 fixed types with a monthly formula, as specified.
- **All four career tracks.** Ship one well, stub the others.
- **Day/night cycle.** Lovely; eats time in lighting and shop-hours edge cases.
- **IPO subscription with lottery allotment.** A whole sub-system.
- **Short selling and margin.** Genuine teaching value, genuinely risky content. If included: Act 4+, MS ≥ 80, hard-capped, explicit warning.
- **Mobile / touch controls.** Needed for real students; a real chunk of work.
- **Simulated class cohort with named rivals for class rank.** Charming, not load-bearing.

### ❌ Not realistic — I'd advise against

| Idea | Why not |
|---|---|
| **Real live market data / real company names** | Licensing, terms-of-use, and it makes the app look like it gives real investment guidance to minors. Your fictional-ticker choice was right |
| **Real-money or broker integration** | Regulatory territory a student capstone shouldn't enter |
| **Options, futures, F&O** | Can't be taught responsibly here. Read-only explainer, then stop |
| **A true limit-order-book with NPC traders** | Fun engineering, wrong project. Near-zero extra learning over "fill against the simulated price," costs weeks |
| **Real academic content in the education system** | It's a finance game. Exams draw on financial-literacy questions dressed as subjects; simulating a real Class 12 syllabus is a different product |
| **Personalised investment advice from the AI advisor** | Even fictional, keep it about *concepts*. Keep Fin's rule #1 and the rule-based fallback so a Gemini outage can't produce unreviewed advice |
| **Loot boxes / gacha / paid gems** | Gambling mechanics aimed at minors in a financial-literacy app is a contradiction. The hardcoded `350` gems should be deleted, not implemented |
| **Full 3D cutscenes, voice acting, custom rigs** | Art budget you don't have. Projected text + procedural avatars is the right fidelity |
| **Procedurally expanding city** | The hand-placed 42×38 grid is an asset. Don't trade authored quality for generated size |

---

## 16. Decisions taken, risks, and what's still open

### 16.1 Decisions taken

| # | Decision | Consequence |
|---|---|---|
| 1 | **Scope: 8-week MVP, then Acts 3–4 to week 15** | Acts 1–4 fully specified here; built in that order |
| 2 | **Currency: ₹ with realistic Indian scales** | Display-layer only; storage stays integer subunits. Every figure in this doc is the spec |
| 3 | **Audience: 13–18** | Drop `age_8_11` from the `AgeBracket` enum and registration. No content fork: one story, full scam consequences. 15+ already auto-consents, so only 13–14 needs the parent flow |
| 4 | **Guide: Fin, the coin-drone** | Cheaper than a humanoid NPC; the AI Advisor tower becomes its firmware shop; Money Sense unlocks visible modules. Voice stays deadpan, not cute |
| 5 | **Progression: objective-gated** (§5) | Nothing advances on a timer or a purchase. Every unlock is an earned, visible checkbox |
| 6 | **Education is a first-class system** (§6) | A playable term loop whose effects chain across all four acts |
| 7 | **Housing drives the meters** (§9.3) | Where you live sets Happiness and study efficiency, closing the loop back into money |

Dropping the 8–11 bracket touches `AgeBracket` in `schema.prisma`, `ageBracketMap` in `auth.ts`, `Register.tsx`, `getBaselinesByAgeBracket()` and the quiz generator's age parameter. Small, but it is a schema change — cleanest inside Phase 0.

### 16.2 Risks on the record

1. **Week 5 is load-bearing.** A finished, polished Act 1 proves the engine and guarantees a demo. Treat it as a hard gate.
2. **Framing.** A game showing a rising portfolio can be read as advice. Mitigations: fictional tickers, Fin never predicting, every debrief benchmarked against a boring index, a persistent "simulated · educational" marker. Worth a paragraph in your report.
3. **The existing fake economies are load-bearing for the demo.** If a reviewer buys a supercar for free during your viva, credibility is gone. Phase 0 is demo insurance.
4. **Determinism vs a shared market.** Deterministic replay survives only if the market is seeded on `(MARKET_SEED, simTime)` and never on per-user state. Write it down as an invariant with a test.
5. **Content volume is the real schedule risk.** Acts 1–4 is ~32 chapters × 3–5 objectives ≈ 120 objectives, plus dialogue, 12 scam archetypes with variants, news templates and subject question banks. Write it in batches, not interleaved with engine work, and keep every word in typed data files.
6. **The education scheduler could swallow the game.** A 14-slot weekly grid is engaging for some players and homework for others. Mitigation: sensible auto-fill with one tap ("study balanced", "maximise income"), so the scheduler is a lever for players who want it and never a chore for those who don't. Build the auto-fill in the same week as the grid, not later.
7. **Cutting order under pressure.** Cut Act 2 content before the news/inbox system; cut Act 4 before Act 3; cut Tier-B city features before either.

### 16.3 Still open — I'll assume the default unless you say otherwise

| # | Question | Default |
|---|---|---|
| 8 | Does the parent dashboard need story progress, grades and Scam Radar? | Out of MVP scope; existing page untouched |
| 9 | Should the weekly slot grid be a full drag-and-drop planner or a simple per-day picker? | Per-day picker with auto-fill presets — much cheaper, and it dodges risk #6 |
| 10 | Household-income flag (drives need-based scholarship) — set at character creation or randomised? | Player choice at creation, framed as backstory rather than difficulty |

---

*Nothing in this draft has been implemented. Acts 1–4, the Objective Ledger, the Education engine and the housing–meter coupling are specified above; on your go-ahead I'd start with week 1 — Phase 0 — since it is both the smallest slice and the one every other week stands on.*
