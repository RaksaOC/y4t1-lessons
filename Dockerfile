# Study hub: static pages in public/ plus the Next.js API routes (Ask first holds the Gemini key).
FROM node:26-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:26-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:26-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 NODE_OPTIONS=--max-old-space-size=192 DATA_DIR=/data
# accounts database (SQLite); mount a volume here so it outlives the container
RUN mkdir -p /data && chown node:node /data
VOLUME /data
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
# to add an admin: docker exec -it <container> node scripts/admin-add.mjs
COPY --from=build --chown=node:node /app/scripts/admin-add.mjs ./scripts/admin-add.mjs
COPY --from=build --chown=node:node /app/src/server/auth/password.mjs ./src/server/auth/password.mjs
USER node
EXPOSE 3000
CMD ["node", "server.js"]
