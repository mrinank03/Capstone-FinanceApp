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
