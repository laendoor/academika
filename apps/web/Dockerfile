# Dev only: deps without a build; compose bind-mounts the source over /app.
# Kept first so the default target (last stage) stays the production runner.
FROM node:26-slim AS dev
WORKDIR /app
RUN chown node:node /app
# Non-root so .next in the bind mount is not root-owned on Linux hosts (assumes host uid 1000).
USER node
ENV NEXT_TELEMETRY_DISABLED=1
COPY --chown=node:node package*.json ./
RUN npm ci
EXPOSE 3000
CMD ["npm", "run", "dev"]

FROM node:26-slim AS builder
ARG APP_VERSION=dev
ARG APP_SHA=dev
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_APP_VERSION=$APP_VERSION
ENV NEXT_PUBLIC_APP_SHA=$APP_SHA
# public/ has no tracked files, so a clean checkout lacks it and the runner COPY fails.
RUN mkdir -p public && npm run build

FROM node:26-slim AS runner
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
RUN groupadd -r appuser && useradd -r -g appuser appuser
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0

COPY --from=builder /app/public ./public
COPY --from=builder --chown=appuser:appuser /app/.next/standalone ./
COPY --from=builder --chown=appuser:appuser /app/.next/static ./.next/static

USER appuser
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/ || exit 1

CMD ["node", "server.js"]
