FROM node:20-slim

WORKDIR /app

# Optional Google OAuth client ID (not a secret; never commit real value)
ARG VITE_GOOGLE_CLIENT_ID=""
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID

# Dependencies first (cached layer)
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json vitest.config.ts ./
COPY src/ src/
COPY tests/ tests/

CMD ["npm", "test"]
