# Stage 1: Build frontend and compile TypeScript
FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build:server || true
RUN npx vite build || true

# Stage 2: Production runtime (Python + Node.js)
FROM python:3.11-slim

# Install Node.js 20 and git
RUN apt-get update && apt-get install -y curl git ca-certificates && \
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && \
    apt-get install -y nodejs && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

# Install Doorstop Python library
RUN pip install --no-cache-dir doorstop pyyaml

WORKDIR /app

# Copy application files
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY bridge/ ./bridge/
COPY package.json ./
COPY src/server/db/schema.sql ./dist/server/db/schema.sql

# Create data and requirements directories
RUN mkdir -p /app/data /data/requirements

# Configure environment
ENV REPO_PATH=/data/requirements
ENV PORT=3000
ENV NODE_ENV=production
ENV DB_PATH=/app/data/doorstop-web.db
ENV LOG_LEVEL=info

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

CMD ["node", "dist/server/index.js"]
