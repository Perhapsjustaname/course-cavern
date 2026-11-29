# The production image: a small self-contained Next server, plus what it needs
# to bring the database schema up to date when it starts.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN BUILD_STANDALONE=1 npm run build

FROM node:22-alpine
LABEL app=course-cavern
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build /app/db/migrations ./db/migrations
COPY --from=build /app/scripts/lib/migrate.mjs /app/scripts/lib/env.mjs ./scripts/lib/
COPY --from=build /app/scripts/migrate-production.mjs ./scripts/
# A new named volume takes its owner from this folder, so uploads can be written.
RUN mkdir -p storage && chown node:node storage
USER node
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate-production.mjs && exec node server.js"]
