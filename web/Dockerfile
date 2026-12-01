FROM node:20-slim

WORKDIR /app

# Dependencies first (cached layer)
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json vitest.config.ts ./
COPY src/ src/
COPY tests/ tests/

CMD ["npm", "test"]
