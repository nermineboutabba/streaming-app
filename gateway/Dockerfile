# Build from repo root context:
#   docker build -f gateway/Dockerfile .

FROM node:22-alpine AS builder

WORKDIR /app/gateway
COPY gateway/package*.json ./
RUN npm ci --omit=dev

FROM node:22-alpine

RUN apk upgrade --no-cache && \
    rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg

WORKDIR /app
COPY proto ./proto

WORKDIR /app/gateway
COPY --from=builder /app/gateway/node_modules ./node_modules
COPY gateway/package*.json ./
COPY gateway/server.js ./

RUN chown -R node:node /app
USER node

ENV NODE_ENV=production \
    PORT=3001 \
    GRAPHQL_PORT=4000

EXPOSE 3001 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
