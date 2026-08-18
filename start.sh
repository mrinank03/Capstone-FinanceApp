#!/bin/bash
echo "============================================"
echo "   FinCraft - Starting Development Server"
echo "============================================"
echo ""
echo "Starting database and cache via Docker..."
docker compose up -d mongo redis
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
echo "Press Ctrl+C to stop the server"
echo "============================================"
echo ""

npm run dev
