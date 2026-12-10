# Image de production (Next.js standalone).
# NEXT_PUBLIC_* est intégré au bundle : la valeur doit être passée en build arg.

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
ARG NEXT_PUBLIC_TILE_URL
ARG NEXT_PUBLIC_PHOTO_URL
ENV NEXT_PUBLIC_TILE_URL=$NEXT_PUBLIC_TILE_URL
ENV NEXT_PUBLIC_PHOTO_URL=$NEXT_PUBLIC_PHOTO_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Régénère public/data/places.json (gtadb + data/extra + data/private si présent).
RUN CATALOG_SKIP_IMAGES=1 npm run data
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
