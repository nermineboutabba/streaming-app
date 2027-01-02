# Build from repo root context:
#   docker build -f video-service/Dockerfile .

FROM node:22-alpine AS builder

RUN apk add --no-cache python3 make g++

WORKDIR /app/video-service
COPY video-service/package*.json ./
RUN npm ci --omit=dev

FROM node:22-alpine

RUN apk upgrade --no-cache && \
    rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg

WORKDIR /app
COPY proto ./proto

WORKDIR /app/video-service
COPY --from=builder /app/video-service/node_modules ./node_modules
COPY video-service/package*.json ./
COPY video-service/src ./src

RUN mkdir -p /app/video-service/data /app/video-service/src/uploads && chown -R node:node /app
USER node

ENV NODE_ENV=production \
    PORT=3002 \
    GRPC_PORT=50052 \
    DB_PATH=/app/video-service/data/videos.db \
    UPLOAD_DIR=/app/video-service/src/uploads

EXPOSE 3002 50052

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3002) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/app.js"]
