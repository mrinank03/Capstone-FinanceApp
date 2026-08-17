# FinCraft 🏙️📈

A gamified personal-finance simulator for students, built as a 3D city you walk
around. Earn money from gigs, open a bank account, invest in a simulated market,
survive random life events, and learn to spot a scam — all with fictional
tickers and no real money anywhere.

**Target audience: 13–18.** See [`docs/story-mode-design.md`](docs/story-mode-design.md)
for the full design: story mode, life stages, the education system, and the
news-driven market simulator.

---

## Quick start

**Prerequisites:** Node.js 18+, a local MongoDB running as a replica set (see
below — one-time setup, a few minutes).

```bash
git clone https://github.com/mrinank03/Capstone-FinanceApp.git
cd Capstone-FinanceApp
npm install
cp .env.example .env          # optionally add GEMINI_API_KEY for AI features
./start.sh
```

`start.sh` checks MongoDB is reachable and is a replica set, installs
dependencies, generates the Prisma client, and runs `npm run dev` (turbo, all
three apps: api, worker, web).

Once the API is up, **seed the content** — the app has no stocks, events or
shop items until you do:

```bash
curl -X POST http://localhost:3001/api/sim/seed
```

- Frontend: **http://localhost:5173**
- API: **http://localhost:3001** · health check at `/health`

### Local MongoDB setup

The ledger uses Prisma's `$transaction` (see `packages/database/src/repos/ledger.ts`)
so every rupee that moves is atomic — and MongoDB only supports multi-document
transactions on a replica set, even a single-node one. Standard installs
(`brew install mongodb-community`) start a plain standalone `mongod`, so this is
one extra step, done once:

```bash
# Find your config (Homebrew on Apple Silicon: /opt/homebrew/etc/mongod.conf;
# Intel: /usr/local/etc/mongod.conf; Linux: /etc/mongod.conf)
echo '
replication:
  replSetName: rs0' >> /usr/local/etc/mongod.conf   # adjust path if needed

brew services restart mongodb-community   # or: launchctl kickstart -k gui/$(id -u)/homebrew.mxcl.mongodb-community

mongosh --eval 'rs.initiate({_id: "rs0", members: [{_id: 0, host: "127.0.0.1:27017"}]})'
```

Existing data is untouched — this only changes how mongod starts, not where it
stores data. Confirm it worked:

```bash
mongosh --quiet --eval 'rs.status().set'   # should print rs0
```

---

## Project structure

```
apps/
  api/        Express REST API — routes, auth, orchestration
  web/        React + Vite + react-three-fiber — the 3D city and HUD
  worker/     The clocks: market ticks, monthly salary, bills, life events
packages/
  shared/     Types, constants, money, progression, catalogs. No I/O.
  simulation/ Pure engines: GBM, RNG, market stepping, interest. No database.
  database/   Prisma schema and client, plus repository adapters (ledger, market)
  ai-client/  Gemini client with a rule-based fallback
docs/
  story-mode-design.md   The design document driving current work
```

**The layering rule:** `shared` and `simulation` are pure and testable;
`database` owns Prisma; `api` and `worker` orchestrate. The client renders state
and posts intents — **it never decides an outcome.** Every reward, price and
purchase is computed server-side.

**Money is integer paise** everywhere (100 = ₹1.00). Only
`packages/shared/src/money.ts` converts to rupees for display; nothing else
divides by 100.

---

## Common commands

```bash
npm run dev            # all apps in watch mode (turbo)
npm run build          # build every package and app
npm run test           # run all test suites
npm run db:generate    # regenerate the Prisma client after a schema change
npm run db:push        # push the schema to MongoDB
```

Per-workspace:

```bash
npm run dev   -w @fincraft/api
npm run test  -w @fincraft/simulation
npm run build -w @fincraft/web
```

After editing `packages/database/prisma/schema.prisma`, run `npm run db:generate`
then `npm run db:push`.

---

## Environment variables

Copy `.env.example` to `.env`. The ones worth knowing:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | MongoDB connection string. Needs a replica set — see "Local MongoDB setup" above |
| `JWT_SECRET` | Signs auth cookies. Change it outside development |
| `GEMINI_API_KEY` | Optional. Without it, quiz/feedback fall back to rule-based generation |
| `SIM_MINUTES_PER_DAY` | Real minutes per simulated day. `1440` = real time, `1` for development |
| `DEMO_MODE` | Compresses the clock to ~15s per simulated day for demos. Overrides the above |
| `MARKET_SEED` | Seed for the shared market. **Must be identical for the API and the worker** |

### Demo Mode

For a walkthrough or a viva, set `DEMO_MODE=true` and restart. Simulated days
pass in ~15 seconds so months of salary, interest and market movement happen
while you watch. It only changes the clock — every rule stays the same, so
nothing you demonstrate under it is a special case.

---

## How the simulation works

Two clocks, deliberately separate:

1. **The market clock is global.** Every player trades the same prices, so it
   advances exactly once per tick, before any user is processed. Prices are
   seeded on `(MARKET_SEED, simTime)` — never on per-user state — which is what
   makes the price history deterministic and replayable no matter how many
   players exist.
2. **The personal calendar is per user** — salary, FD interest, life events,
   hearts — seeded from that user's own seed, so their events are reproducible
   and independent of everyone else's.

Money only moves through `recordTransaction` in `@fincraft/database`, which
enforces the ledger invariant:

```
cash == sum(all transaction amounts)
```

You can assert it for the logged-in player at any time:

```bash
curl -b cookies.txt http://localhost:3001/api/sim/reconcile
```

---

## Management

```bash
npm run dev            # start api + worker + web (Ctrl+C to stop all three)
```

**Hard reset** (deletes all data — MongoDB, not just the app):

```bash
mongosh fincraft --eval 'db.dropDatabase()'
npm run db:push -w @fincraft/database
curl -X POST http://localhost:3001/api/sim/seed   # once the API is running
```

---

## Troubleshooting

**"Connection refused" or "Server selection timeout"**
MongoDB isn't running, or is on a different port than `DATABASE_URL` expects.
Check with `mongosh --eval 'db.adminCommand("ping")'`.

**"Transactions numbers are only allowed on a replica set" / similar**
Your mongod is standalone. Follow "Local MongoDB setup" above — a plain install
does not enable this by default.

**Charts are empty / no prices**
The market has not ticked yet. Confirm the content seed ran, and check the
worker's terminal output for `📈 Market day N`.

**Migrating an existing database**
The `8-11` age bracket was retired. If you have users on it:

```bash
npm run backfill:age -w @fincraft/database
```

---

## Testing

```bash
npm run test                          # everything
npm run test -w @fincraft/shared      # ledger, money, progression, gigs
npm run test -w @fincraft/simulation  # GBM, RNG, market determinism
```

The suites concentrate on the pure packages, where the rules live: the ledger
invariant, the XP curve, money formatting, and market determinism from a fixed
seed.

---

## License

MIT
