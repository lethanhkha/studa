FROM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY client/package.json ./client/

RUN npm ci

COPY shared ./shared
COPY server ./server
COPY client ./client

RUN npm run build -w @studa/shared \
  && npm run build -w @studa/server \
  && npm run build -w @studa/client

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3300
ENV CLIENT_DIST_DIR=/app/client/dist

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY client/package.json ./client/

RUN npm ci --omit=dev --workspace=@studa/shared --workspace=@studa/server \
  && npm cache clean --force \
  && mkdir -p /data/uploads \
  && chown -R node:node /app /data/uploads

COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

USER node
EXPOSE 3300

HEALTHCHECK --interval=10s --timeout=3s --retries=6 --start-period=15s \
  CMD node -e "fetch('http://127.0.0.1:3300/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/dist/index.js"]
