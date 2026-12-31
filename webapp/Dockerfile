# IA Friendly - Dockerfile optimisé multi-stage
# Build: from repo root with docker build -f webapp/Dockerfile .
# Run:   docker run -p 3000:3000 ia-friendly:latest

FROM node:26.15.1-alpine AS base

# Étape 1: installer les dépendances (cache séparé)
FROM base AS deps
WORKDIR /app
COPY webapp/package.json webapp/package-lock.json ./
RUN mkdir -p prisma
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci
RUN npx prisma generate

# Cible CI uniquement : le test HTTPS génère un certificat local avec OpenSSL.
FROM deps AS test
RUN apk add --no-cache openssl
COPY webapp/ .
USER node
CMD ["npm", "test"]

# Étape 2: build Next.js (standalone)
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY webapp/ .
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN mkdir -p public
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Étape 3: image de production minimale
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Copy Prisma engine for runtime
COPY --from=deps /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=deps /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=deps /app/prisma ./prisma
# Charge les secrets Docker (/run/secrets) dans l'environnement au démarrage
COPY scripts/load-secrets.sh /usr/local/bin/load-secrets.sh
RUN chmod +x /usr/local/bin/load-secrets.sh
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENTRYPOINT ["/usr/local/bin/load-secrets.sh"]
CMD ["node", "server.js"]
