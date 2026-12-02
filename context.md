# FinCraft — Project Context

> A self-contained briefing for anyone (human or LLM) picking this project up cold.
> It explains what is being built, the level progression the game is organised around,
> how the code is arranged, what already works, and what remains.
> Read this before changing anything. Where it and the code disagree, the code wins.

---

## 1. What we are building

FinCraft is a gamified personal-finance simulation for ages 12 and up. The teaching idea is
that financial lessons stick when a decision has consequences, so the game never presents
lessons as text to read. The player lives in a small 3D city and builds a financial life
by acting:

**Earn → Manage → Save → Borrow → Invest → Experience consequences → Learn → Build wealth**

The city is the physical interface for financial activity; the player's phone is the
information hub. Everything the player *does* happens in a building. Everything they
*look at* happens on the phone.

It is a university capstone project. The repository is `Capstone-FinanceApp`; the npm
workspace root is named `fincraft`. Origin is `github.com/mrinank03/Capstone-FinanceApp`;
several people work on it, each on their own branch.

### Design principle

Never teach by displaying a definition. Instead:

> Introduce a situation → let the player decide → simulate the consequence → explain →
> test understanding.

Premature fixed-deposit withdrawal is the canonical example. The player opens a deposit,
later tries to break it, watches the penalty rate wipe out the interest they thought they
had, and only then does Benny explain what happened. The quiz question comes after all of
that. Keep this ordering when adding features.

---

## 2. The level progression

Eight playable levels, **0 through 7**. Each introduces one area of personal finance,
gates the next behind required objectives plus a mandatory quiz, and unlocks a slice of
the UI so a new player is never shown every financial system at once.

Loop per level:

> Narrative → explore → learn through interaction → complete objectives → quiz → next level

| Level | Name | Narrator | Question it answers | Unlocks |
|---|---|---|---|---|
| 0 | Financial Foundations | Fin | What is left after I get paid? | Finances + Quests apps |
| 1 | Savings & Banking Basics | Benny | What does a savings account do for me? | Savings interest, side quests, Banking + News apps |
| 2 | Fixed Deposits | Benny | Why lock away my own money? | Fixed deposits |
| 3 | Loans, Credit & EMIs | Benny (+ Rex) | What does borrowed money cost me? | Loans, credit card, property purchase, Property app |
| 4 | Taxes & Rental Income | Fin (+ Rex) | Where did the rest of my salary go? | Tax breakdown, rental income, Tax app |
| 5 | Investing Basics | Milo (+ Fin) | What can I invest in? | Index funds, mutual funds, commodities, capital gains, Market app |
| 6 | Equities, Debt & SIP | Milo | How do investments behave, and how do I invest steadily? | Equities, debt, SIP + calculator |
| 7 | Portfolio Management | Fin (+ Milo) | How do I combine all of this? | Portfolio analytics, diversification, crypto, Advisor app |

**Level 7 is the final playable level.** Passing its quiz awards Level 8, Graduated: a rank
with no objectives or quiz, so finishing is something the player visibly holds.

The catalogue lives in `packages/shared/src/levels.ts`. Each level lists its objectives,
concepts, unlocked features, unlocked overlays, unlocked phone apps and quiz reward.

### Objectives

Every objective has a `kind`:

- `visit` / `acknowledge` — genuine UI events. The client reports them, and the server
  still validates that the objective exists and belongs to the player's current level.
- `state` / `action` — evaluated server-side against real game state by
  `apps/api/src/services/progression.ts`. The client is never trusted to claim "I opened
  a fixed deposit".

Objective completion is **sticky**: something true once stays complete even if the player
later spends the money. Making progress revocable would let a market dip demote someone
mid-level, which teaches nothing.

### Quizzes

`packages/shared/src/levelquiz.ts` holds eight quizzes of five MCQs each. The level quiz
is played full screen, one question at a time (`LevelQuizOverlay`,
`POST /api/progression/quiz/start` and `/answer`). The level's narrator introduces it. Each
pick is marked instantly, green or red. A wrong pick costs one of 3 hearts and the player
stays on the question until they find the right answer; the explanation shows once they do.
Running out of hearts fails the attempt and closes the quiz, and it can be retried any time.
Options are shuffled per attempt. The shuffle lives on the server (`GameState.levelQuizRun`),
so the client only sends an on-screen position and correct answers never leave the server.
Clearing every question passes. The reward pays once; retaking a passed quiz for practice
pays nothing.

---

## 3. The four narrators

| Narrator | Role | Domain |
|---|---|---|
| **Fin** 🦉 | Financial mentor, main narrator | Planning, income, expenses, tax, net worth, portfolio |
| **Benny** 🏦 | Banker | Savings, interest, FDs, loans, EMI, credit cards |
| **Milo** 📈 | Market guide | Funds, commodities, equities, debt, SIP, risk |
| **Rex** 🏠 | Estate agent | Buying property, home loans, rent, primary vs investment |

Thirty dialogue scripts live in `packages/shared/src/narrators.ts`, keyed by id so an
`acknowledge` objective can point at the exact script the player must read. Reading a
script **to its last line** is what marks it seen and completes the attached objective;
dismissing early does not count.

Scripts play one line at a time in the bottom-left panel
(`apps/web/src/components/narrator/NarratorPanel.tsx`). Space/Enter advance, Escape closes.

---

## 4. Side quests

`packages/shared/src/sidequests.ts` — ten optional decision-shaped scenarios, unlocked at
Level 1. Each presents a situation, offers choices with **no correct one marked**, applies
a real consequence to the player's balance, and only then explains and reveals the
branches not taken. Categories: `decision`, `budget`, `credit`, `market`, `emergency`.

Repeatable quests can be replayed for practice but pay out once. A negative outcome is
capped at what the player actually has, so a quest can hurt without bankrupting someone
out of the game.

### Minigames

`packages/shared/src/minigames.ts` holds short practice games, served through
`/api/minigames` and played in `MiniGamePlayer.tsx`. Scores are kept in `MiniGameScore`.

### Side jobs

The Gigs phone app (`packages/shared/src/jobs.ts`, `/api/jobs`, `JobRun`) offers short
repeatable jobs, unlocked by level. There are at most 12, with 5 shifts per in-game month.
Every job is scored on the server from a seed the client never sees, and pays through the
ledger with 10% tax. Some are played in the phone, some at a building, some in the city.

### Career and salary

Separate from gigs. The player has a career job (`packages/shared/src/careers.ts`: 16
illustrative jobs, two more at each finance level, earlier ones stay open). The Job Centre
(`CareerPanel`) has two tiles:
- **Work** (`POST /api/career/work`, once per sim month): the screen fades to black and back,
  then "MONEY CREDITED" shows centre screen (`stores/work.ts`, `WorkSequence`). The month's
  salary is credited, with income tax taken on the payslip. Nothing to play.
  `GameState.salaryPaidMonth` guards the month; a month not collected is lost.
- **Job listings** (`GET /api/career`, `POST /api/career/switch`): compare every job (gross,
  take-home, per hour, hours, commute, perk) and switch to any open one. A switch takes
  effect next month (`pendingCareerJobId` / `pendingCareerMonth`, promoted by the worker or
  the career route); this month is still paid by the current job.

The worker no longer pays salary daily, and XP level-ups no longer change `monthlyIncome`.

L0 and L1 jobs are finished. Everything from L2 up is being refactored so each job is
interactive and teaches its level. See `docs/jobs-refactor/07-refactor-plan.md`.

---

## 5. Game time

One in-game **month** is the unit, with thirty days to the month.

- **Online:** 5 real minutes = 1 in-game month, which is 10 seconds per in-game day.
- **Offline:** 60 real minutes = 1 in-game month, and time stops accruing after
  **30 in-game days**. Without that cap someone returning after a fortnight would find a
  financial life transformed by events they never saw.
- The leftover fraction of a day is carried on `GameState.dayFraction`, so ten offline
  ticks add up to exactly one day rather than ten rounded-down zeroes.
- The player is "online" if `GameState.lastSeenAt` is within 3 minutes. `GameLayout` posts
  `/api/user/heartbeat` every 60 seconds to keep that true.
- On return, `AwaySummary` reads `/api/user/away` and shows what happened, assembled from
  the ledger rather than a stored summary so the two cannot disagree.

**There is deliberately no wall clock.** `simTime` advances a whole day per tick, so an
hour:minute readout would be a fiction the player tries to map onto their own clock. The
HUD shows a **DD/MM date and a day counter** instead.

---

## 6. The in-game phone

`apps/web/src/components/phone/` — a GTA-style handset. Apps appear as levels unlock them;
locked apps are drawn greyed with the level that opens them, because seeing what is coming
is part of the progression.

`finances` (L0), `quests` (L0), `jobs` (L0, shown as Gigs), `banking` (L1), `news` (L1), `realestate` (L3), `tax` (L4),
`stocks` (L5), `advisor` (L7).

The News feed has **no model behind it**. A headline is a view of something that already
happened — a macro event, a price move, a payment leaving the account — and storing a
second copy would only give the two a way to disagree. `/api/news` assembles it per request.

---

## 7. Stack

- **Monorepo:** npm workspaces + Turborepo. **npm, not pnpm** — `package.json` pins
  `"packageManager": "npm@10.0.0"` and every root script uses `npm run -w`.
- **Front end:** React 18, Vite, TypeScript, React Three Fiber (`three` + `fiber` + `drei`
  + `postprocessing`), Zustand, Recharts, Tailwind with a light/dark theme.
- **API:** Express + TypeScript. Helmet, CORS, cookie-parser, rate limiting, Zod, JWT +
  bcrypt.
- **Worker:** a plain Node tick loop.
- **Data:** MongoDB via Prisma (`provider = "mongodb"`).
- **AI:** a provider chain in `@fincraft/ai-client`, `gemini → groq → rule-based`, with
  per-provider budgets and a cache in Mongo. Playable with no key.
- **3D art:** Kenney CC0 kits on a 1-unit footprint, so tiles map 1:1 with no scaling.

---

## 8. Repository layout

```
apps/
  api/       Express REST API                    (@fincraft/api)
  web/       React + Vite + React Three Fiber    (@fincraft/web)
  worker/    Node background tick loop           (@fincraft/worker)
packages/
  database/   Prisma schema + client             (@fincraft/database)
  shared/     types, catalogues, game rules      (@fincraft/shared)
  simulation/ the maths                          (@fincraft/simulation)
  ai-client/  LLM provider chain                 (@fincraft/ai-client)
```

```
api        -> database, shared, simulation, ai-client
worker     -> database, shared, simulation
web        -> shared   [declared; imported nowhere — see §13]
simulation -> shared
ai-client  -> shared, database
database   -> (leaf)
```

### 8.1 `packages/shared/src`

| File | Holds |
|---|---|
| `levels.ts` | Levels 0–7, objectives, feature/overlay/app unlocks, asset-category gating |
| `narrators.ts` | The four narrators and all dialogue |
| `levelquiz.ts` | Eight level quizzes, 40 questions |
| `sidequests.ts` | Ten side quests with branches and outcomes |
| `minigames.ts` | Minigame catalogue and scoring |
| `jobs.ts` | Side jobs: catalogue, round generators and scoring |
| `phone.ts` | Phone app definitions |
| `finance.ts` | Savings APY, FD products, loan products, tax slabs, property listings, expenses, time constants |
| `achievements.ts` | Achievement catalogue (seven, behaviour-based) |
| `constants.ts` | Assets: stocks, index funds, commodities, crypto, bonds, mutual funds, FDs, events, shop items |
| `types.ts`, `utils.ts` | Shared types and helpers |

Catalogues are **code, not data**, for the same reason achievements are: they are rules the
game applies, not rows a player edits. Only player *progress* is persisted.

### 8.2 `packages/simulation/src`

`gbm.ts`, `rng.ts`, `interest.ts`, `events.ts`, `level.ts` (XP), plus:

- `emi.ts` — `calculateEMI`, `amortisationSchedule`, `summariseLoan`, `splitPayment`,
  `isAffordable`
- `tax.ts` — `computeIncomeTax` (returns the per-band working, not just a total),
  `monthlyTaxDeduction`, `taxableRentalIncome`, `computeCapitalGains`
- `sip.ts` — `projectSIP`, `sipGrowthSeries`, `requiredMonthlyForTarget`

### 8.3 `apps/api/src`

Twenty-two routers under `/api/*`:

`auth`, `user`, `portfolio`, `invest`, `shop`, `quiz`, `feedback`, `events`, `sim`,
`learn`, `achievements`, `progression`, `bank`, `loans`, `property`, `sip`, `quests`,
`minigames`, `jobs`, `tax`, `news`, `fuel`.

Services: `ledger`, `level`, `progression` (objective evaluation, level advancement).
Middleware: `auth` (+ `requireParent`, `requireConsent`), `error-handler`, `request-logger`.
No controller layer — route handlers hold the logic.

### 8.4 `apps/web/src`

- `game3d/` (28 files) — the city. `CityCanvas.tsx` is the root; `config.ts` holds the
  42×38 grid.
- `components/overlays/` (19) — building interiors, each a panel rather than a route.
- `components/jobs/` — the Gigs app and each job's screen.
- `components/hud/` (13) — top bar, bottom menu, `QuickActions`, status panel, plus
  `ObjectiveTracker`, `CameraModeHint`, `ActiveJobHUD`, `LevelUpBanner`, `AwaySummary`.
  `QuickActions` → Navigation picks one destination; `NavigationPointer` guides there with the
  tutorial's yellow beacon and edge arrow (`BeaconArrow`) and clears on arrival. The top
  compass strip is gone. Building name tags hide while the tutorial or narrator is talking.
- `components/narrator/`, `components/phone/` — narration and the handset.
- `stores/` (11 Zustand) — `game`, `auth`, `properties`, `overlay`, `navigation`,
  `customization`, `theme`, `progression`, `narrator`, `activeJob`, `graphics`.
- Four routes only: `/login`, `/register`, `/` (game), `/parent`. Everything else is an
  overlay.

### 8.5 `apps/worker/src/index.ts`

Per tick: step the market once (globally), then per player decide how much in-game time
they earned and spend it. Each in-game day: income, tax, fixed expenses, savings interest,
random events. On day 1 of an in-game month: rent, EMIs, credit-card interest, FD
compounding and maturity, property appreciation. On `SIP_DEBIT_DAY`: SIP instalments.

---

## 9. Data model

`packages/database/prisma/schema.prisma` — 24 models:

`User`, `GameState`, `Transaction`, `Asset`, `PriceHistory`, `CandleData`, `Investment`,
`ShopItem`, `Inventory`, `UnlockedAchievement`, `ActiveMacroEvent`, `MarketSentiment`,
`EventDefinition`, `OccurredEvent`, `QuizAttempt`, `FeedbackRequest`,
`Loan`, `Property`, `SipPlan`, `CompletedQuest`, `MiniGameScore`, `JobRun`, `LlmBudget`,
`LlmCache`.

`GameState` carries the curriculum state: `financeLevel`, `completedObjectives`,
`passedQuizLevels`, `seenDialogues`, `savings`, `interestEarned`, `creditCardBalance`,
`monthlyExpenses`, `taxPaidThisYear`, `rentalIncomeYTD`, `capitalGainsYTD`, `simDay`,
`dayFraction`, `lastSeenAt`.

---

## 10. Running it

```bash
npm install
cp .env.example .env
./start.sh
```

`./start.sh` is safe to re-run. It uses whatever Mongo is on port 27017, starts Docker Mongo
only if nothing is, checks the replica set, syncs the schema, seeds an empty database, and
starts everything with hot reload. If a local `mongod` is what holds your data, start it
first, or you will get an empty Docker database instead.

Without the seed there are no assets, shop items or event definitions, and levels 5–7 have
nothing to trade.

Web: http://localhost:5173 · API health: http://localhost:3001/health

One `.env` at the repo root for all apps. `GEMINI_API_KEY` and `GROQ_API_KEY` are optional.

---

## 11. Invariants — read before changing these

### The game clock is coupled across three places

1. `REAL_MINUTES_PER_MONTH` in `apps/web/src/game/clock.ts` (the HUD countdown) — **5**
2. `SIM_MINUTES_PER_MONTH` in `.env` and `docker-compose.yml` (what the worker reads) — **5**
3. The worker's tick alignment in `apps/worker/src/index.ts`

Both sides derive from **wall-clock time**, not process start. Change one without the
others and the countdown drifts from the moment income lands.

Offline rate and cap are `REAL_MINUTES_PER_MONTH_OFFLINE` and `MAX_OFFLINE_DAYS` in
`packages/shared/src/finance.ts`. They are game design, not deployment config, so they are
deliberately not environment variables.

### The clock lives in `apps/web`, not in `@fincraft/shared`

`@fincraft/shared` compiles to CommonJS and Vite serves linked workspace sources raw, so
importing it from the browser fails at runtime. Nothing server-side needs the clock
helpers. Do not "fix" this by moving the clock into `shared`.

### `financeLevel` is not `level`

`GameState.level` is the XP/net-worth number the HUD bar shows, 1–10.
`GameState.financeLevel` is the curriculum position, 0–7 plus Level 8 once graduated, and
is what **almost every feature gate keys off**. Buildings are the exception: `minLevel` in
`BUILDING_CONFIG` checks XP `level`. Confusing them is what would let a player reach the crypto desk at Level 2.

`ASSET_CATEGORY_MIN_LEVEL` in `levels.ts` deliberately overrides `Asset.unlockLevel` for
the same reason: that column is keyed to XP, which rises just by playing.

### Catalogues are code, not data

Levels, objectives, narrators, quizzes, side quests, tax slabs, loan products and property
listings all live in `packages/shared`. They are rules, not rows. Only progress is
persisted.

### Savings is a separate balance from cash

The Level 1 lesson is that money in a pocket earns nothing, which needs somewhere for it
not to be. The worker credits interest on `GameState.savings` only.

### Property is server-side

Rent is taxable income, so the worker has to see what the player owns. `Property.slot` is
the index into the city's fixed list of claimable buildings, assigned in purchase order so
a property keeps its building across reloads. `stores/properties.ts` reads it rather than
recomputing the ordering.

### Overlays must carry explicit light-mode values

The theme defaults to light and the overlay shell is `bg-white dark:bg-slate-900`. A panel
that hardcodes dark-only colours renders white on white. `BankOverlay.tsx` is the reference.

### Free-look uses pointer lock, and the browser banner comes with it

A page cannot hide "press esc to show your cursor". Drag-to-look and hidden-cursor versions
were tried and rejected, because without pointer lock the mouse stops at the window edge.
Escape frees the cursor and a click on the city resumes.

### A locked panel opens and explains itself

It does not refuse to open. A button that does nothing reads as broken, and seeing what
you are working towards is part of the progression. `OverlayContainer` draws the lock
screen. The bottom menu is the exception: its buttons stay hidden until they are unlocked.

---

## 12. What works

Playable end to end from Level 0 to Level 7:

- The 3D city — four-lane roads, traffic lights, traffic, pedestrians, walk-in buildings
- Level progression with objectives, narration, quiz gating and level-up unlocks
- Savings with daily interest; fixed deposits with real maturity figures and a punitive
  early-withdrawal penalty
- Loans with EMI, amortisation, an affordability refusal, and prepayment
- Property: buy with a down payment and a loan, let out for rent, sell; appears in the city
- Progressive income tax with the per-band working shown, plus a what-if slider that kills
  the "a raise leaves me worse off" misconception
- Capital gains tax on realised profit, short- and long-term
- Index funds, mutual funds, commodities, equities, debt and crypto, gated by level
- SIP calculator and running SIP plans debited monthly by the worker
- Ten side quests, forty quiz questions, thirty narration scripts
- Minigames, and 12 side jobs in the Gigs app, four of them finished designs
- The phone with nine apps, unlocking progressively
- Offline simulation with a cap and a "while you were away" summary
- Gems, coins, XP, behaviour-based achievements
- AI advisor, quizzes and feedback through the provider chain, with a rule-based fallback
- Parent role, consent gate, parent dashboard

`npm run build` passes across all seven workspaces.

---

## 13. What is left

1. **Only `packages/ai-client` has tests (131).** In every other workspace the `test`
   script runs nothing, so a green `npm run test` proves little. The highest-value targets
   are the job scorers and the pure functions in
   `packages/simulation`: `calculateEMI`, `amortisationSchedule`, `computeIncomeTax`
   (band boundaries), `computeCapitalGains` (the long-term cutoff) and `projectSIP`.
   After that, the objective evaluators in `apps/api/src/services/progression.ts`.
2. **The daily-reward slot is gone rather than built.** The bottom menu now points at side
   quests. If a daily-login reward is wanted, it needs a model, a route and a panel.
3. **`CandleData` is still empty in practice.** OHLC is aggregated from the price series
   server-side. Either populate the model or delete it.
4. **`apps/web` declares `@fincraft/shared` but imports nothing from it.** The only mention
   is the comment in `game/clock.ts` explaining why the clock is not there. Leave the
   dependency or drop it, but do not start importing (see §11).
5. **`/health` reports only that the API is up.** It does not check the database.
6. **`jsonwebtoken` sits in the workspace root** rather than `apps/api`.
7. **`README.md` claims MIT with no `LICENSE` file.** Left alone deliberately — licensing
   is a team call.
8. **`npm run lint` does not run.** Every workspace has a `lint` script calling `eslint
   src/`, but `eslint` is not a dependency of any of them and there is no config file, so
   it exits 127 (`command not found`) rather than reporting zero problems. Either install
   and configure ESLint or drop the scripts — a lint step that cannot fail is worse than
   no lint step.
9. **Crypto assets are seeded but there is no separate risk gate** beyond the Level 7
   unlock and the warning dialogue. If a hard confirmation is wanted before a first crypto
   purchase, it needs adding to the buy path.

---

## 14. Conventions

**Commits:** lowercase conventional prefix, optional scope, imperative summary — `feat:`,
`fix(game3d):`, `feat(hud):`. Bodies are substantial and explain *why*, including what the
old behaviour was and why it was wrong. The history carries most of the reasoning behind
the current design and is worth reading back through.

**Branching:** a feature branch per person, PRs into `main`.

**Before a PR:** `npm run build`, plus `npm run test -w @fincraft/ai-client` if you touched
that package. Lint does not run yet (see §13).

---

## 15. Principles for future work

1. **Do not overwhelm the player.** Features unlock progressively. A new system needs a
   level.
2. **Every mechanic must teach something.** Ask "what concept does this teach?" before
   building it.
3. **Prefer experiential learning.** "Open an FD and decide how much to lock away" beats
   "read about an FD".
4. **Quizzes validate, they do not teach.** If a question covers something the player was
   never made to *do*, the level design is wrong, not the quiz.
5. **Narrators contextualise.** Fin, Benny, Milo and Rex explain what just happened and
   why it matters.
6. **The phone absorbs information density.** Do not add another readout to the HUD.
7. **Avoid feature bloat.** New work should strengthen the financial-life simulation.
