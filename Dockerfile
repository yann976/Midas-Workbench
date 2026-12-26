# syntax=docker/dockerfile:1.7

FROM node:22-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@9.15.9
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS web-builder
COPY apps/web apps/web
COPY packages/db packages/db
COPY packages/shared packages/shared
RUN READ_DATABASE_URL="postgres://midas_reader:build-only@127.0.0.1:5432/postgres" pnpm --filter @midas/web build

FROM base AS web
ENV NODE_ENV=production
COPY --from=web-builder --chown=node:node /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml /app/tsconfig.base.json ./
COPY --from=web-builder --chown=node:node /app/node_modules ./node_modules
COPY --from=web-builder --chown=node:node /app/apps/web ./apps/web
COPY --from=web-builder --chown=node:node /app/packages/db ./packages/db
COPY --from=web-builder --chown=node:node /app/packages/shared ./packages/shared
USER node
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3100/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["pnpm", "--filter", "@midas/web", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3100"]

FROM deps AS worker
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --chown=node:node apps/worker apps/worker
COPY --chown=node:node packages/db packages/db
COPY --chown=node:node packages/shared packages/shared
ENV NODE_ENV=production
ENV BROWSER_EXECUTABLE_PATH=/usr/bin/chromium
USER node
ENTRYPOINT ["pnpm", "--filter", "@midas/worker", "cli"]
CMD ["schedule"]
