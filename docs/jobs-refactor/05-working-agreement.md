# Working Agreement

## How decisions get made

1. **Ideate first, build second.** For each step, offer several concrete ideas
   (usually 3–4 per level or per job) with a short description of each.
2. **The user picks; we stick with the picks.** Do not add jobs the user did not
   choose. Ideas that were not chosen are parked in the docs, not built.
3. **Ask when something is genuinely ambiguous** rather than guessing. For
   example, "Café job at L0" could have meant Cashier or Café Counter; the user
   was asked and chose Cashier.
4. **Read answers carefully.** The user sometimes amends an option rather than
   picking it as written (for example "instead of gold give cash, rest option 1
   is fine").
5. **Go level by level.** Finish and test one level's jobs before moving on.

## How the work is done

- **No subagent-driven execution.** The user asked for this explicitly; all
  work is done directly in the main session.
- **Terse replies.** The user asked for compressed "caveman" replies in chat.
  This applies to chat only. Code, comments and docs are written in normal
  prose.
- **Do not touch personal accounts.** Create a dedicated test account for each
  level instead. `m12@g.com` and `m2@g2.com` are the user's own accounts.
- **Commit only when asked.** The work lives on the `side-gigs` branch.
- **No Playwright.** It runs a real Chrome with the 3D game and heats the laptop.
  The user checks visuals in their own browser.

## Conventions in the code

- **Server owns truth.** Rounds come from a seed stored server-side. The client
  sends picks, never scores. All pay goes through `recordTransaction`.
- **Comments explain why**, matching the existing codebase style: block
  comments at the top of files and on non-obvious decisions.
- **Per-frame state lives in plain mutable singletons** (`playerPosition`,
  `buildingMarkers`, `jobWorld`), not React state. The HUD polls them.
- **The web app does not import `@fincraft/shared`.** Pass what the client needs
  in the round, or mirror the value with a comment naming its source.
- **Coins are integers**, where 100 = 1.00. Use `formatCoins` for display.
- **City spots must be road tiles.** Verify any new spot with `isRoad` and
  `isWalkable` from `game3d/config.ts`.

## Running and testing

### Launch

```bash
git pull --no-rebase origin main   # branches diverge; merge, don't rebase
npm install
npm run db:generate                # stale Prisma client breaks the build after a checkout
./start.sh                         # Mongo check, db push, seed, turbo dev
# Game: http://localhost:5173   API: http://localhost:3001/health
```

After editing `packages/shared`, rebuild it with
`npm run build -w @fincraft/shared` so the API dev server picks it up.

### Type-check

```bash
(cd packages/shared && npx tsc --noEmit -p .)
(cd apps/api && npx tsc --noEmit -p .)
(cd apps/web && npx tsc --noEmit -p .)
```

### Test accounts (local dev DB only)

| Email | Password | Level | Sees |
|---|---|---|---|
| `tester-l0@fincraft.dev` | `Tester@12345` | financeLevel 0 | 2 jobs |
| `tester-l1@fincraft.dev` | `Tester@12345` | financeLevel 1 | 4 jobs |
| `tester-l2@fincraft.dev` | `Tester@12345` | financeLevel 2 | 6 jobs |
| `tester-l3@fincraft.dev` | `Tester@12345` | financeLevel 3 | 7 jobs |
| `tester-l4@fincraft.dev` | `Tester@12345` | financeLevel 4 | 9 jobs |
| `tester-l5@fincraft.dev` | `Tester@12345` | financeLevel 5 | 10 jobs |
| `tester@fincraft.dev` | `Tester@12345` | financeLevel 8 (max), 50,000.00 cash | All 12 jobs |

These live in one machine's local DB, so user ids differ per machine. Accounts were
remade on 2026-11-06 with `/api/auth/register`, then setting `financeLevel`,
`completedObjectives` and `passedQuizLevels` in `GameState`. Only those fields
are set: no FDs, loans or property come with them.

### Resetting a test account's shifts

```bash
mongosh --quiet fincraft --eval 'const u=db.User.findOne({email:"tester-l1@fincraft.dev"}); db.JobRun.deleteMany({userId:u._id})'
```

### API smoke test (pattern used in the session)

```bash
J=cookies.txt
curl -s -c $J -H 'Content-Type: application/json' \
  -d '{"email":"tester-l1@fincraft.dev","password":"Tester@12345"}' localhost:3001/api/auth/login
curl -s -b $J localhost:3001/api/jobs
curl -s -b $J -X POST localhost:3001/api/jobs/job_cashier/start
curl -s -b $J -H 'Content-Type: application/json' -d '{"answers":{...}}' \
  localhost:3001/api/jobs/runs/<runId>/submit
```

### What was verified

- All packages type-check.
- Fuzz test, 300 seeds per job:
  - a perfect submission scores 1.0;
  - an empty submission scores 0;
  - no hidden fields leak into the round (the café `mood` text is visible by
    design);
  - brute force confirms the best score is always reachable for Gig Board,
    Drop Shipping and Bike Repair.
- Live API:
  - **Cashier:** Gold shift paid +13.50 net, and the ledger cash moved by
    exactly that amount.
  - **Double submit:** rejected.
  - **Dog walk:** an instant submit was rejected as `TOO_FAST`; a 60 m walk
    paid 9.00 + 2.70 bonus − 1.17 tax = 10.53.
  - **Delivery:** an instant submit was rejected as `TOO_FAST`; a poor route
    (112 m against the best 65 m) scored Bronze.
- All 12 city spots are on walkable road.

### What has not been verified

- Anything visual in the browser: the HUD, pins, beacons, dog, parcels and
  full-screen views.
