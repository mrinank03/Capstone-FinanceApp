#!/usr/bin/env bash
#
# FinCraft dev launcher.
#
# It used to run `docker compose up -d mongo redis` unconditionally. That is
# wrong on this machine twice over: a local mongod already owns port 27017, so
# the container either fails to bind or shadows it and the app comes up against
# an empty database that looks exactly like data loss; and nothing in the repo
# imports redis, so the second container was never used at all.
#
# So: use whatever Mongo is already listening, fall back to Docker only if
# nothing is, and make sure the replica set and the seed content are there
# before handing over to the dev servers.

set -euo pipefail
cd "$(dirname "$0")"

MONGO_PORT=27017
API_PORT=3001
WEB_PORT=5173

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

# ---------------------------------------------------------------- environment
[ -f .env ] || die "No .env at the repo root. Copy .env.example and fill it in."

# The Prisma CLI runs with its own workspace as cwd, so it never sees this file
# on its own -- db:push fails with 'Environment variable not found: DATABASE_URL'
# unless it is exported here first.
set -a
# shellcheck disable=SC1091
source .env
set +a

[ -n "${DATABASE_URL:-}" ] || die "DATABASE_URL is not set in .env"

# Both keys are optional. The provider chain skips an unconfigured tier exactly
# as it skips an exhausted one, and rule-based always answers.
[ -n "${GEMINI_API_KEY:-}" ] || echo "note: GEMINI_API_KEY unset - tier 1 will be skipped"
[ -n "${GROQ_API_KEY:-}" ]   || echo "note: GROQ_API_KEY unset - tier 2 will be skipped"

# ---------------------------------------------------------------------- mongo
say "Checking MongoDB on :$MONGO_PORT"

if nc -z localhost "$MONGO_PORT" 2>/dev/null; then
    echo "  already running - leaving it alone"
else
    command -v docker >/dev/null || die "Nothing on :$MONGO_PORT and no docker. Start mongod, or install Docker."
    echo "  nothing listening - starting the container"
    docker compose up -d mongo
    for _ in $(seq 1 30); do
        nc -z localhost "$MONGO_PORT" 2>/dev/null && break
        sleep 1
    done
    nc -z localhost "$MONGO_PORT" 2>/dev/null || die "Mongo did not come up on :$MONGO_PORT"
fi

# The API ledger uses prisma.$transaction, and Mongo only supports multi-document
# transactions on a replica set. A standalone mongod here means every write that
# moves money fails at runtime, so check it now rather than at the first purchase.
if command -v mongosh >/dev/null; then
    if ! mongosh --quiet --port "$MONGO_PORT" --eval 'rs.status().ok' >/dev/null 2>&1; then
        echo "  replica set not initiated - initiating rs0"
        mongosh --quiet --port "$MONGO_PORT" --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})' >/dev/null
        sleep 3
    fi
    echo "  replica set: $(mongosh --quiet --port "$MONGO_PORT" --eval 'rs.status().set' 2>/dev/null || echo unknown)"
else
    echo "  mongosh not installed - skipping the replica-set check"
fi

# ----------------------------------------------------------------- toolchain
if [ ! -d node_modules ]; then
    say "Installing dependencies"
    npm install
fi

say "Generating the Prisma client and syncing the schema"
npm run db:generate
npx prisma db push --schema packages/database/prisma/schema.prisma --skip-generate

# --------------------------------------------------------------------- serve
say "Starting api, worker and web"

# Job control, so the background npm gets a process group of its own. Killing
# the npm pid alone leaves turbo and the three tsx watchers orphaned and still
# holding :3001 and :5173; killing the negated pid takes the whole tree, which
# is what Ctrl+C did for free back when npm ran in the foreground.
set -m
npm run dev &
DEV_PID=$!
set +m

# Printed once at startup and once on the way out. The dev servers stream logs
# forever, so the banner scrolls out of reach within seconds and there is no
# 'end' to scroll to while it runs -- reprinting on exit puts the address back
# on screen at the one moment the scrollback stops moving.
READY=0
banner() {
    cat <<EOF

============================================
  FinCraft is up

  Game:    http://localhost:$WEB_PORT
  API:     http://localhost:$API_PORT/health

  Ctrl+C to stop
============================================

EOF
}

stop() {
    trap - INT TERM EXIT
    kill -TERM -"$DEV_PID" 2>/dev/null || kill -TERM "$DEV_PID" 2>/dev/null || true
    printf '\033]0;\007'
    [ "$READY" = "1" ] && banner
    return 0
}
trap stop INT TERM EXIT

# Wait for the API before touching it. tsx compiles on boot, so this is a few
# seconds even on a warm machine.
for _ in $(seq 1 60); do
    curl -sf "http://localhost:$API_PORT/health" >/dev/null 2>&1 && break
    kill -0 $DEV_PID 2>/dev/null || die "The dev server exited during startup"
    sleep 1
done

# Without the seed there are no assets, shop items or event definitions, and
# levels 5-7 have nothing to trade. Re-seeding is safe: it deliberately leaves
# Asset.currentPrice alone so a live market is never rewound.
if command -v mongosh >/dev/null; then
    ASSETS=$(mongosh fincraft --quiet --port "$MONGO_PORT" --eval 'db.Asset.countDocuments()' 2>/dev/null || echo 0)
    if [ "${ASSETS:-0}" -eq 0 ]; then
        say "Empty database - seeding content"
        curl -sf -X POST "http://localhost:$API_PORT/api/sim/seed" >/dev/null && echo "  seeded"
    fi
fi

# Wait for Vite too, not just the API. Vite prints its own startup block, and
# the banner is worth nothing if it lands above that and scrolls away.
for _ in $(seq 1 60); do
    curl -sf -o /dev/null "http://localhost:$WEB_PORT" 2>/dev/null && break
    kill -0 $DEV_PID 2>/dev/null || die "The dev server exited during startup"
    sleep 1
done
sleep 1

READY=1
banner

# The title bar holds the address for as long as the window is open, which is
# the one place the log stream cannot scroll it away.
printf '\033]0;FinCraft - localhost:%s\007' "$WEB_PORT"

# And open it, so the address is rarely needed at all. NO_OPEN=1 skips this.
if [ "${NO_OPEN:-}" != "1" ] && command -v open >/dev/null; then
    open "http://localhost:$WEB_PORT"
fi

wait $DEV_PID
