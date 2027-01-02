# Build from repo root context:
#   docker build -f user-service/Dockerfile .

FROM node:22-alpine AS builder

WORKDIR /app/user-service
COPY user-service/package*.json ./
RUN npm ci --omit=dev

FROM node:22-alpine

RUN apk upgrade --no-cache && \
    rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg

WORKDIR /app
COPY proto ./proto

WORKDIR /app/user-service
COPY --from=builder /app/user-service/node_modules ./node_modules
COPY user-service/package*.json ./
COPY user-service/auth.js user-service/db.js user-service/kafka.js user-service/server.js ./

RUN mkdir -p /app/user-service/data && chown -R node:node /app
USER node

ENV NODE_ENV=production \
    GRPC_PORT=50051 \
    METRICS_PORT=3000 \
    DATA_FILE=/app/user-service/data/data.json

EXPOSE 3000 50051

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.METRICS_PORT || 3000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
