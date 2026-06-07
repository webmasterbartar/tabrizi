# Tabrizi Gold Platform — production image
# Build context: repository root (tala/) — see docker-compose.yml

FROM node:20-alpine AS backend-deps
WORKDIR /app/platform/backend
COPY platform/backend/package.json platform/backend/package-lock.json* ./
RUN npm ci

FROM node:20-alpine AS frontend-deps
WORKDIR /app/platform/frontend
COPY platform/frontend/package.json platform/frontend/package-lock.json* ./
RUN npm ci

FROM node:20-alpine AS frontend-builder
WORKDIR /app/platform/frontend
COPY --from=frontend-deps /app/platform/frontend/node_modules ./node_modules
COPY platform/frontend/ ./
RUN npm run build

FROM node:20-alpine AS builder
WORKDIR /app/platform/backend
COPY --from=backend-deps /app/platform/backend/node_modules ./node_modules
COPY platform/backend/ ./
COPY platform/*.html /app/platform/
COPY platform/assets /app/platform/assets
COPY platform/font /app/platform/font
COPY platform/partials /app/platform/partials
COPY --from=frontend-builder /app/platform/frontend/dist ./public
RUN npx prisma generate && npm run build

FROM node:20-alpine AS runner
RUN apk add --no-cache tini wget
WORKDIR /app/platform/backend

ENV NODE_ENV=production
ENV PORT=3000

COPY platform/backend/package.json platform/backend/package-lock.json* ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/platform/backend/dist ./dist
COPY --from=builder /app/platform/backend/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/platform/backend/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/platform/backend/public ./public
COPY platform/backend/prisma ./prisma
COPY platform/backend/prisma.config.ts ./
COPY platform/backend/scripts ./scripts

COPY platform/*.html /app/platform/
COPY platform/assets /app/platform/assets
COPY platform/font /app/platform/font
COPY platform/partials /app/platform/partials

RUN mkdir -p uploads && chown -R node:node /app
USER node

EXPOSE 3000
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
