# Capstone Project

Comprehensive fintech-learning platform combining an API, web client, background worker, and supporting packages. This README explains the project's purpose, features, architecture, local development setup, Docker usage, database seeding, testing, and contributor guidance so a new developer or reviewer can get started quickly.

**Contents**
- **Overview**: high-level description and goals
- **Features**: what the app provides
- **Architecture & folders**: services and important files
- **Prerequisites**: required tools and versions
- **Local setup**: step-by-step to run locally
- **Docker**: how to run via Docker Compose
- **Database**: Prisma schema & seeding
- **Environment Variables**: list and purpose
- **Development workflows**: linting, testing, and build
- **Troubleshooting & FAQ**
- **Contributing** and **Contact**

---

**Overview**

This repository contains a full-stack learning and simulation platform focused on teaching investing and finance concepts through interactive modules, simulations, quizzes, and a shop. It includes:

- `apps/api`: TypeScript backend exposing REST endpoints used by the web client and workers.
- `apps/web`: React + Vite front-end single-page app used by end users.
- `apps/worker`: background job processor for async tasks (e.g., simulation, notifications).
- `packages/*`: shared utilities, AI client, simulation engines, and database helpers.
- `packages/database`: Prisma schema and seed scripts for the database.

Intended users: students, parents, educators, and reviewers looking to evaluate or run the project locally or in Docker.

**Primary goals**
- Provide interactive learning on finance and investing.
- Simulate market behavior and portfolio performance.
- Offer quizzes, feedback, and gamified leveling and rewards.

---

**Features**

- User authentication and authorization (see `apps/api/src/routes/auth.ts`).
- Learning modules and content pages (front-end routes in `apps/web/src/pages`).
- Simulated market events and random generators (`packages/simulation/src`).
- Portfolio creation, simulated trading, and visualization (`apps/web/src/components/StockChart.tsx`, `CandlestickChart.tsx`).
- Quizzes with scoring and progress tracking (`apps/api/src/routes/quiz.ts`, `apps/web/src/pages/Quiz.tsx`).
- Feedback & shop systems for rewards (`apps/api/src/routes/feedback.ts`, `apps/api/src/routes/shop.ts`).
- Background worker tasks for running simulations and ledger updates (`apps/worker/src/index.ts`).
- Shared types and utility functions in `packages/shared`.

---

**Architecture & Important Files**

- API server: [apps/api](apps/api) — entry point `src/server.ts`; middleware in `src/middleware` (auth, error handling, request logging); routes under `src/routes`.
- Web client: [apps/web](apps/web) — React app with Vite; main entry `src/main.tsx`; pages in `src/pages`; components in `src/components`.
- Worker: [apps/worker](apps/worker) — independent Node process for scheduled/async work.
- Packages:
  - `packages/database`: Prisma schema at `prisma/schema.prisma` and seed script `prisma/seed.ts`.
  - `packages/simulation`: market models, GBM, RNG, levels.
  - `packages/ai-client`: AI utilities (Gemini client or rule-based fallback).
  - `packages/shared`: shared types, constants, and utilities.
- Root files: `docker-compose.yml`, `mongo-init.js`, `start.bat`, `setup-database.bat`.

---

**Prerequisites**

- Node.js >= 18 (recommended LTS)
- pnpm or npm (pnpm recommended for monorepo speed)
- Docker & Docker Compose (for containerized development)
- MongoDB (if running without Docker) and a PostgreSQL database used by Prisma (if configured)
- Git

---

**Local development (recommended using pnpm workspace)**

1. Install dependencies at the repo root:

```powershell
pnpm install
```

2. Configure environment variables. Create `.env` files in each app that needs them (example list further below).

3. Set up the database and seed data (see Database section).

4. Run the API and Web concurrently (example using Turbo or pnpm workspace scripts):

```powershell
pnpm --filter ./apps/api dev
pnpm --filter ./apps/web dev
# In a separate terminal
pnpm --filter ./apps/worker dev
```

Notes: replace `pnpm` with `npm` if you prefer: `npm run dev` inside each package.

---

**Docker (quick start)**

Use Docker Compose to start services together (API, web, worker, DB):

```powershell
docker-compose up --build
```

There are convenience scripts at the repo root: `start.bat` (Windows) to orchestrate common starts, and `setup-database.bat` to initialize local DBs.

---

**Database (Prisma & seeding)**

- Prisma schema: `packages/database/prisma/schema.prisma` — defines core models used by the API.
- Seed script: `packages/database/prisma/seed.ts` to insert initial users, demo portfolios, and baseline content.

To seed locally (example):

```powershell
cd packages/database
pnpm install
pnpm prisma migrate deploy   # or prisma migrate dev for local migrations
pnpm ts-node prisma/seed.ts
```

If using Docker Compose, initial DB setup may be automated via `mongo-init.js` or container entrypoints included in `docker-compose.yml`.

---

**Environment variables**

Create `.env` files for `apps/api`, `apps/web`, and `apps/worker`. Important variables include:

- `DATABASE_URL` — connection string for Prisma-backed database (Postgres/SQLite depending on setup).
- `MONGO_URL` — MongoDB connection string used by certain services.
- `PORT` — server port for the API.
- `JWT_SECRET` — secret for signing JWTs.
- `NODE_ENV` — `development` or `production`.
- `AI_API_KEY` — optional key for AI integrations in `packages/ai-client`.

Examples and additional env vars are referenced in the apps' `package.json` scripts and `src` code; check `apps/api/src/server.ts` and front-end `vite.config.ts` for usages.

---

**Development workflows**

- Linting: run ESLint across workspace (if configured):

```powershell
pnpm lint
```

- Type checking and builds:

```powershell
pnpm --filter ./apps/api build
pnpm --filter ./apps/web build
```

- Running tests: (if tests are present)

```powershell
pnpm test
```

---

**Troubleshooting**

- API 500s: check `apps/api` logs and `packages/database` migrations.
- Frontend CORS errors: ensure `apps/api` `CORS` origin includes the dev server URL (usually `http://localhost:5173`).
- Docker resource limits: increase Docker Desktop resources if containers fail to start.
- Missing environment variables: confirm `.env` files are present and loaded. The apps may use `dotenv` or platform-specific loaders.

---

**Where to look in the code**

- Authentication and middleware: [apps/api/src/middleware](apps/api/src/middleware)
- API routes: [apps/api/src/routes](apps/api/src/routes)
- Front-end pages: [apps/web/src/pages](apps/web/src/pages)
- Shared types: [packages/shared/src/types.ts](packages/shared/src/types.ts)
- Simulation logic: [packages/simulation/src](packages/simulation/src)

---

**Contributing**

- Fork the repo and open a pull request for changes.
- Follow the repo's coding style and run linters and tests before submitting.
- For major changes, open an issue to discuss design and compatibility.

---

**Contact & Support**

If you need help running the project or have questions, open an issue in the repository or contact the maintainer listed in `package.json` at the package root.

---

If you'd like, I can also:

- Add example `.env` templates for `apps/api`, `apps/web`, and `apps/worker`.
- Add quick-start scripts to `package.json` to run the whole stack locally.
- Generate a smaller README summary tailored for end users.

The updated README is in the repository root: [README.md](README.md)
# FinCraft - Gamified Finance for Kids 🎮💰

A **server-authoritative**, deterministic, single-user simulation that teaches kids basic personal finance through earning, spending, investing (FD + stocks), random life events, quizzes, and AI-powered feedback.

## 🚀 Quick Start (The Reliable Way)

### Prerequisites
- Node.js 18+
- Docker & Docker Compose

### 1. Initial Setup
```bash
# Clone and install dependencies
git clone https://github.com/mrinank03/Capstone-FinanceApp.git
cd Capstone-FinanceApp
npm install

# Configure Environment
cp .env.example .env
# (Optional) Edit .env to add GEMINI_API_KEY for AI features
```

### 2. Start the App
This command builds the services and starts them in the background.
```bash
docker-compose up -d
```
*Wait about 15-30 seconds for the containers to fully initialize.*

### 3. Seed Initial Data
You **must** run this command to populate the database with stocks, items, and events.
```bash
curl -X POST http://localhost:3001/api/sim/seed
```

### 4. Access the App
- **Frontend**: [http://localhost:5173](http://localhost:5173)
- **API**: [http://localhost:3001](http://localhost:3001)

---

## 🛠️ Management Commands

### Stop the App (Keep Data)
```bash
docker-compose down
```

### Hard Reset (Fixes Issues)
**⚠️ Deletes all data and starts fresh.**
```bash
# 1. Stop and remove volumes
docker-compose down -v

# 2. Start again
docker-compose up -d

# 3. Seed data (wait for API to be ready first)
curl -X POST http://localhost:3001/api/sim/seed
```

### View Logs
```bash
docker-compose logs -f
```

---

## 🔧 Troubleshooting

### "Connection Refused" or "Server selection timeout"
This usually means the API cannot connect to MongoDB.
1. **Check for local Mongo**: Run `lsof -i :27017` to see if a local MongoDB process is running. If so, stop it (e.g., `brew services stop mongodb-community`).
2. **Hard Reset**: Run the Hard Reset commands above.

### "Prisma Client" errors during build
The Dockerfiles in this project are configured to build the database package locally within the container. If you edit `packages/database`, you may need to rebuild:
```bash
docker-compose up -d --build
```

---

## 📁 Project Structure

```
├── apps/
│   ├── api/          # Express REST API
│   ├── web/          # React + Vite frontend
│   └── worker/       # Background tick engine
├── packages/
│   ├── database/     # Prisma schema & client
│   ├── shared/       # Types, constants, utils
│   ├── simulation/   # RNG, GBM, interest, events
│   └── ai-client/    # Gemini + rule-based feedback
├── docker-compose.yml
└── package.json
```

## 📄 License
MIT
