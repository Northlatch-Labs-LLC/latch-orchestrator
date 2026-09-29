# Latch Orchestrator — production image (single container, minimum resources)
# Build context: the product repo root + the latch-harness SEA binary.
#   docker build -t localhost:5000/northlatch/latch-orchestrator:1.0.0 \
#     --build-arg LATCH_BIN_PATH=<abs path to latch-linux-x64> .
FROM node:24-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Dependencies first (cached layer).
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Application + built PWA.
COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
COPY public ./public
COPY server ./server
COPY scripts ./scripts
COPY admin ./admin
COPY dev.mjs ./
RUN npm run build

# The real harness engine (SEA binary — standalone, no node required by it).
ARG LATCH_BIN_PATH=./latch-linux-x64
COPY ${LATCH_BIN_PATH} /usr/local/bin/latch-harness
RUN chmod 0755 /usr/local/bin/latch-harness

ENV NODE_ENV=production \
    PORT=8785 \
    DATA_DIR=/data \
    LATCH_BIN=/usr/local/bin/latch-harness

EXPOSE 8785
VOLUME ["/data"]

HEALTHCHECK --interval=15s --timeout=5s --retries=5 --start-period=20s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8785/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

CMD ["npx", "tsx", "server/index.ts"]
