# FinCraft 🎮💰

A finance game for kids. Instead of reading lessons about money, you walk around a small 3D city, take a job, open a bank account, buy and sell stocks, pick up property, and find out what happens.

The idea is that the lessons land better when they cost you something. Sell in a panic and you feel it. Leave a deposit alone until it matures and you feel that too. Achievements reward the patient decisions rather than the number of hours played.

Built as a capstone project.

---

## Where the project is right now

The game is playable end to end. You can register, earn, invest, and watch a market move.

**Working:**
- The 3D city — roads, traffic, pedestrians, and buildings you can walk into
- Buildings open as panels: bank, stock market, job centre, dealership, store, property
- A live market with real candlestick charts
- A day/night cycle where one in-game day takes five real minutes, and payday lands at the end of it
- Property you buy actually shows up in the city as a building you own
- Gems, coins, quizzes, and achievements tied to how you play
- AI feedback on your decisions, with a sensible fallback when no API key is set

**Not there yet:**
- The achievements panel is marked "coming soon" in the UI
- There are no automated tests. `npm run test` passes because there's nothing to run — don't read a green result as a working build.

Most recent work has been on the city itself and the heads-up display: getting traffic moving properly, scaling buildings and cars so they read at the right size, adding a mini-map, and making the panels legible in light mode.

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

`./start.sh` is the nicer loop. It runs only the database and cache in Docker and everything else on your machine with hot reload:

```bash
./start.sh
```

A few things worth knowing:

- **This project uses npm, not pnpm**, despite what you might expect from a monorepo.
- The `.env` file lives at the repo root — one file for everything, not one per app.
- `GEMINI_API_KEY` is optional. Without it the AI feedback falls back to rule-based responses.

### When it breaks

Most problems are the API failing to reach MongoDB. Usually that's a local Mongo already holding port 27017 — check with `lsof -i :27017` and stop it.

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
  database/   Prisma schema and seed data (MongoDB)
  shared/     types, constants, the achievement catalogue
  simulation/ the maths — market movement, interest, random events
  ai-client/  Gemini, with a rule-based fallback
```

The front end is React and Vite, with the city built in React Three Fiber. State is Zustand. The API is Express.

**One thing to be careful with:** the length of an in-game day is set in three places — the front-end clock, the `SIM_MINUTES_PER_DAY` environment variable, and the worker. They all have to agree. If you change one and not the others, the countdown the player sees drifts away from the actual payday, and it's a confusing bug to track down.

---

## Working on it

Everyone works on their own branch (`raghav-codez`, `mrink-codes`, `parth-codes`) and opens a PR into `main`.

For commits, the existing history is a good guide: a short lowercase summary with a prefix like `feat:` or `fix(game3d):`, and a body that explains *why* the change was needed and what was wrong before. It's worth reading back through — past commits explain a lot of the decisions in the codebase.

Run `npm run lint` and `npm run build` before opening a PR.

## License
MIT
