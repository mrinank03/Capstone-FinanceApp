FROM node:20

WORKDIR /app

COPY package*.json ./
COPY turbo.json ./
COPY tsconfig.base.json ./

COPY packages/database/package.json ./packages/database/
COPY packages/shared/package.json ./packages/shared/
COPY packages/simulation/package.json ./packages/simulation/
COPY apps/worker/package.json ./apps/worker/

RUN npm install

COPY packages ./packages
COPY apps/worker ./apps/worker

RUN npm run db:generate
RUN npm run build -w @fincraft/database
RUN npm run build -w @fincraft/shared
RUN npm run build -w @fincraft/simulation
RUN npm run build -w @fincraft/worker

CMD ["node", "apps/worker/dist/index.js"]
