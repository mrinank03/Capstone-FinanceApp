# FinCraft 🎮💰

A finance game for kids. Instead of reading lessons about money, you walk around a small 3D city, take a job, open a bank account, borrow, buy property, invest, and find out what happens.

The idea is that the lessons land better when they cost you something. Break a fixed deposit early and watch the interest you were counting on disappear. Stretch a loan tenure to afford the monthly payment, then look at the total. Sell in a panic and feel it. Achievements reward the patient decisions rather than the number of hours played.

The game is organised around **eight levels, 0 to 7**, each introducing one area of personal finance and gated behind objectives you have to actually do plus a quiz. Nothing is unlocked before the level that teaches it, so you are never shown every financial system at once.

Built as a capstone project.

---

## The levels

| Level | Name | Who teaches it | What it answers |
|---|---|---|---|
| 0 | Financial Foundations | Fin | What is left after I get paid? |
| 1 | Savings & Banking Basics | Benny | What does a savings account do for me? |
| 2 | Fixed Deposits | Benny | Why would I lock away my own money? |
| 3 | Loans, Credit & EMIs | Benny, Rex | What does borrowed money really cost? |
| 4 | Taxes & Rental Income | Fin, Rex | Where did the rest of my salary go? |
| 5 | Investing Basics | Milo | What kinds of things can I invest in? |
| 6 | Equities, Debt & SIP | Milo | How do they behave, and how do I invest steadily? |
| 7 | Portfolio Management | Fin, Milo | How do I combine all of it? |

Four narrators carry the teaching — **Fin** for the whole picture and tax, **Benny** for
banking and borrowing, **Milo** for investing, **Rex** for property. They explain what just
happened rather than lecturing up front.

---

## Where the project is right now

Playable end to end, Level 0 through Level 7.

**Working:**
- The 3D city — roads, traffic lights, traffic, pedestrians, buildings you can walk into
- Level progression: objectives, narration, a mandatory quiz per level, and unlocks
- Savings with daily interest, and fixed deposits with a real early-withdrawal penalty
- Loans with EMI and amortisation — the bank refuses a payment you cannot service
- Property: buy with a down payment and a loan, let it out for rent, sell it. It appears
  in the city as a building you own
- Progressive income tax with the per-band working shown, and a slider that demonstrates a
  raise never leaves you worse off
- Capital gains tax when you actually sell
- Index funds, mutual funds, commodities, equities, debt and crypto, each gated by level
- A SIP calculator, and SIP plans the worker debits every in-game month
- Ten side quests, forty quiz questions, twenty-four narration scripts
- An in-game phone with eight apps that unlock as you progress
- Time passes while you are away — slowly, capped — with a summary when you return
- Gems, coins, quizzes, behaviour-based achievements
- AI feedback, quizzes and lessons through a provider chain — Gemini, then Groq, then a
  rule-based tier that never fails, so content appears with no API key at all

**Not there yet:**
- Tests cover one workspace. `packages/ai-client` has 131 of them; every other workspace's
  `test` script is empty, so a green repo-wide run says less than it looks like.
- No daily-login reward. The rail slot that used to say "coming soon" now opens side quests.
- `npm run lint` doesn't actually run. Every workspace calls `eslint src/`, but ESLint
  isn't installed and there's no config, so it exits 127 rather than reporting anything.

---

## Getting it running

You'll need Node 18+ and Docker.

```bash
git clone https://github.com/mrinank03/Capstone-FinanceApp.git
cd Capstone-FinanceApp
npm install
cp .env.example .env
```

Then start everything:

```bash
docker-compose up -d
```

Give it 15–30 seconds, then seed the database. **This step isn't optional** — without it there are no stocks, items, or events to interact with:

```bash
curl -X POST http://localhost:3001/api/sim/seed
```

Open http://localhost:5173 and you're in.

### While developing

`./start.sh` is the nicer loop. It uses whatever MongoDB is already running, falls back to Docker
only if nothing is listening, checks the replica set, seeds an empty database, and runs the three
apps on your machine with hot reload:

```bash
./start.sh
```

A few things worth knowing:

- **This project uses npm, not pnpm**, despite what you might expect from a monorepo.
- The `.env` file lives at the repo root — one file for everything, not one per app.
- `GEMINI_API_KEY` and `GROQ_API_KEY` are both optional. A missing key just means that tier is
  skipped; the chain falls through to rule-based content, and the game plays exactly the same.

### When it breaks

Most problems are the API failing to reach MongoDB. Check what owns the port with `lsof -i :27017`.
A local `mongod` there is fine and `start.sh` will use it — but it must be running as a replica set,
because the ledger writes inside transactions. What you should not do is start the Docker Mongo on
top of a local one: the container has empty volumes, and the app then comes up against an empty
database that looks like lost data.

Failing that, a hard reset fixes almost everything, at the cost of your data:

```bash
docker-compose down -v
docker-compose up -d
curl -X POST http://localhost:3001/api/sim/seed
```

`docker-compose logs -f` shows you what's actually happening.

---

## What's inside

```
apps/
  api/       the REST API
  web/       the React front end, including the 3D city
  worker/    background process that ticks the simulation forward
packages/
  database/   Prisma schema and client (MongoDB)
  shared/     types, and the catalogues: levels, narrators, quizzes, side quests,
              tax slabs, loan and FD products, property listings, achievements
  simulation/ the maths — market movement, interest, EMI, tax, capital gains, SIP
  ai-client/  the LLM chain: prompts, providers, policy, budgets, cache, rule-based tier
```

The catalogues are code rather than database rows on purpose. A level objective is a rule
evaluated against your game state, not a row someone edits — so there is nothing to seed
and nothing to keep in sync. Only your *progress* is stored.

The front end is React and Vite, with the city built in React Three Fiber. State is Zustand. The API is Express.

### Time

While you are playing, **one in-game day passes every real minute**. While you are away it
runs at a tenth of that and stops after 30 in-game days, so you can leave and come back
without finding your financial life unrecognisable. You get a summary of what happened.

There is no wall clock in the HUD on purpose — simulated time runs years ahead of the real
calendar within one session, so an hour:minute readout would just be a fiction. You get a
date and a day counter instead.

**One thing to be careful with:** the length of an in-game day is set in three places — the
front-end clock (`apps/web/src/game/clock.ts`), the `SIM_MINUTES_PER_DAY` environment
variable, and the worker. They all have to agree. If you change one and not the others, the
countdown the player sees drifts away from the moment income actually lands, and it's a
confusing bug to track down.

### Two different "levels"

`level` is the XP number on the HUD bar, 1–10, and it rises just by playing. `financeLevel`
is your position in the taught progression, 0–7, and it is what every feature gate keys off.
They are not the same thing, and mixing them up is what would let someone reach the crypto
desk without ever meeting Milo.

---

## Working on it

Everyone works on their own branch (`raghav-codez`, `mrink-codes`, `parth-codes`) and opens a PR into `main`.

For commits, the existing history is a good guide: a short lowercase summary with a prefix like `feat:` or `fix(game3d):`, and a body that explains *why* the change was needed and what was wrong before. It's worth reading back through — past commits explain a lot of the decisions in the codebase.

Run `npm run build` before opening a PR. `npm run lint` is currently a no-op that exits
with an error — see the note above.

## License
MIT
