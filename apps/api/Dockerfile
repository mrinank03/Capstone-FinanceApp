FROM node:20-alpine AS base

WORKDIR /app

# Install OpenSSL 1.1 compatibility so Prisma query engine can load
# Install OpenSSL compatibility for Prisma + build tools for native addons (bcrypt)
RUN apk add --no-cache openssl python3 make g++

# Install dependencies
COPY package*.json ./
COPY turbo.json ./
COPY tsconfig.base.json ./

COPY packages/database/package.json ./packages/database/
COPY packages/shared/package.json ./packages/shared/
COPY packages/simulation/package.json ./packages/simulation/
COPY packages/ai-client/package.json ./packages/ai-client/
COPY apps/api/package.json ./apps/api/

RUN npm install

# Copy source
COPY packages ./packages
COPY apps/api ./apps/api

# Generate Prisma client
RUN npm run db:generate

# Build
RUN npm run build -w @fincraft/shared
RUN npm run build -w @fincraft/simulation
RUN npm run build -w @fincraft/ai-client
RUN npm run build -w @fincraft/api

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

# Install OpenSSL 1.1 compatibility here as well (runtime dependency)
RUN apk add --no-cache openssl

COPY --from=base /app/node_modules ./node_modules
COPY --from=base /app/packages ./packages
COPY --from=base /app/apps/api ./apps/api
COPY --from=base /app/package.json ./

ENV NODE_ENV=production
EXPOSE 3001

CMD ["node", "apps/api/dist/server.js"]
