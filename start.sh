#!/bin/bash
# Starts FinCraft locally — no Docker. Requires a MongoDB replica set already
# running (see README.md "Local MongoDB setup" if you haven't configured one).
set -e

echo "============================================"
echo "   FinCraft - Starting Development Server"
echo "============================================"
echo ""

# Fail fast with a clear message rather than letting Prisma's connection error
# be the first thing the user sees.
echo "Checking MongoDB..."
if ! mongosh --quiet --eval "db.adminCommand('ping')" >/dev/null 2>&1; then
    echo ""
    echo "  ✗ Could not reach MongoDB on 127.0.0.1:27017."
    echo "    Start it, then re-run this script. See README.md > Local MongoDB setup."
    echo ""
    exit 1
fi

if ! mongosh --quiet --eval "rs.status().ok" 2>/dev/null | grep -q '^1$'; then
    echo ""
    echo "  ✗ MongoDB is running but is not a replica set."
    echo "    The ledger needs one for transactions. See README.md > Local MongoDB setup."
    echo ""
    exit 1
fi
echo "  ✓ MongoDB replica set is up"
echo ""

echo "Installing dependencies (if any)..."
npm install
npm run db:generate

echo ""
echo "============================================"
echo "     FinCraft services are starting up!"
echo "============================================"
echo ""
echo "Open in your browser:"
echo ""
echo "  Main App:     http://localhost:5173"
echo "  API Health:   http://localhost:3001/health"
echo ""
echo "First run? Seed the content once the API is up:"
echo "  curl -X POST http://localhost:3001/api/sim/seed"
echo ""
echo "Press Ctrl+C to stop the server"
echo "============================================"
echo ""

npm run dev
