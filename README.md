# FinCraft - Gamified Finance for Kids 🎮💰

A **server-authoritative**, deterministic, single-user simulation that teaches kids basic personal finance through earning, spending, investing (FD + stocks), random life events, quizzes, and AI-powered feedback.

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose
- MongoDB (or use Docker)
- Redis (or use Docker)

### 1. Clone and Install

```bash
cd Untitled-Capstone
npm install
```

### 2. Environment Setup

Copy the environment template and add your secrets:

```bash
cp .env.example .env
```

Edit `.env` and add:
- `GEMINI_API_KEY` - Your Google Gemini API key
- `JWT_SECRET` - A secure random string

### 3. Start with Docker

```bash
# Start all services (MongoDB, Redis, API, Worker, Web)
docker-compose up

# Or run in background
docker-compose up -d
```

### 4. Start without Docker (Development)

```bash
# Terminal 1: Start MongoDB and Redis locally
# (install and run them separately)

# Terminal 2: Generate Prisma client
npm run db:generate

# Terminal 3: Start API
npm run dev -w @fincraft/api

# Terminal 4: Start Worker
npm run dev -w @fincraft/worker

# Terminal 5: Start Web
npm run dev -w @fincraft/web
```

### 5. Seed Initial Data

```bash
# Call the seed endpoint (after API is running)
curl -X POST http://localhost:3001/api/sim/seed
```

### 6. Access the App

- **Frontend**: http://localhost:5173
- **API**: http://localhost:3001
- **Health Check**: http://localhost:3001/health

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

## 🎮 Features

### Core Gameplay
- **Coin-based currency** - Integer math, no floats
- **Deterministic RNG** - Reproducible simulations
- **Daily ticks** - Stock price updates, interest accrual
- **Random events** - Car breakdowns, bonuses, etc.

### Investments
- **Stocks** - 8 fictional companies with GBM pricing
- **Fixed Deposits** - 4 term options with monthly compounding
- **Panic sell protection** - Fee for selling during crashes

### Progression
- **10 Levels** - Based on net worth, savings, diversification
- **XP System** - Earn from quizzes, purchases, actions
- **7 Hearts/day** - Quiz mechanic with daily reset
- **Shop Items** - Avatars, badges, properties (passive income)

### AI Feedback
- **Gemini integration** - Natural language advice
- **Rule-based fallback** - Deterministic when AI fails
- **Financial health score** - 0-100 rating
- **Actionable tips** - Personalized recommendations

## 🔒 Security

- JWT tokens in HttpOnly cookies
- Bcrypt password hashing (10 rounds)
- Rate limiting per IP
- COPPA compliance (age 13+ consent)
- No PII sent to AI

## 📚 API Endpoints

### Auth
- `POST /api/auth/register` - Register user
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `POST /api/auth/parent-consent` - Grant consent

### Game
- `GET /api/user/me` - User profile + game state
- `GET /api/portfolio` - Holdings & valuations
- `POST /api/invest/buy` - Buy stock
- `POST /api/invest/sell` - Sell stock
- `POST /api/fd/open` - Open fixed deposit

### Shop & Quiz
- `GET /api/shop/items` - Available items
- `POST /api/shop/purchase` - Buy item
- `GET /api/quiz/generate` - Get quiz questions
- `POST /api/quiz/answer` - Submit answers

### Feedback
- `GET /api/feedback` - Latest AI feedback
- `GET /api/events/recent` - Recent events

## 🧪 Testing

```bash
# Run all tests
npm test

# Run specific package tests
npm test -w @fincraft/simulation
npm test -w @fincraft/api
```

## 📦 Deployment

### Frontend (Vercel)
```bash
cd apps/web
vercel
```

### Backend (Render/Railway/Fly)
- Use the Dockerfile in `apps/api/`
- Set environment variables
- Connect MongoDB Atlas / Redis Cloud

## 🗺️ Phase 2 Roadmap

- [ ] Multi-user leaderboards
- [ ] Teacher dashboards
- [ ] In-house AI model
- [ ] A/B testing framework

## 📄 License

MIT

---

Built with ❤️ for financial literacy
