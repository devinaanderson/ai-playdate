# ── Stage 1: build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

# Copy workspace manifests first so Docker can cache the npm install layer
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json  ./packages/shared/
COPY packages/server/package.json  ./packages/server/

# Install all deps (dev included – needed for tsc)
RUN npm ci --workspace=@ai-playdate/shared --workspace=@ai-playdate/server --include-workspace-root

# Copy source
COPY packages/shared/ ./packages/shared/
COPY packages/server/ ./packages/server/

# Compile shared first (server references it via project references)
RUN npm run build --workspace=@ai-playdate/shared
RUN npm run build --workspace=@ai-playdate/server

# ── Stage 2: run ─────────────────────────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app

# Copy workspace manifests for production install
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json  ./packages/shared/
COPY packages/server/package.json  ./packages/server/

RUN npm ci --workspace=@ai-playdate/shared --workspace=@ai-playdate/server --include-workspace-root --omit=dev

# Copy compiled output from builder
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/server/dist  ./packages/server/dist

EXPOSE 8080
ENV NODE_ENV=production

CMD ["node", "packages/server/dist/index.js"]
