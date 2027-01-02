# Build from repo root context:
#   docker build -f interaction-service/Dockerfile .

FROM node:22-alpine AS builder

RUN apk add --no-cache python3 make g++

WORKDIR /app/interaction-service
COPY interaction-service/package*.json ./
RUN npm ci --omit=dev

FROM node:22-alpine

RUN apk upgrade --no-cache && \
    rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg

WORKDIR /app
COPY proto ./proto

WORKDIR /app/interaction-service
COPY --from=builder /app/interaction-service/node_modules ./node_modules
COPY interaction-service/package*.json ./
COPY interaction-service/db.js interaction-service/server.js ./

RUN mkdir -p /app/interaction-service/data && chown -R node:node /app
USER node

ENV NODE_ENV=production \
    GRPC_PORT=50053 \
    METRICS_PORT=3003 \
    DB_PATH=/app/interaction-service/data/interactions.db

EXPOSE 3003 50053

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.METRICS_PORT || 3003) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
