# -------- Base (Node.js + pnpm) --------
  FROM node:24-alpine AS base
  WORKDIR /app
  ENV NODE_ENV=production
  
  # Install pnpm globally
  RUN corepack enable && corepack prepare pnpm@latest --activate
  
  # -------- Dependencies (all deps for build) --------
  FROM base AS deps
  COPY package.json pnpm-lock.yaml ./
  RUN pnpm install --frozen-lockfile
  
  # -------- Build (TypeScript -> dist) --------
  FROM base AS build
  WORKDIR /app
  COPY --from=deps /app/node_modules ./node_modules
  COPY package.json pnpm-lock.yaml ./
  COPY prisma ./prisma
  RUN pnpm exec prisma generate
  COPY tsconfig.json ./
  COPY src ./src
  RUN pnpm run build
  
  # -------- Runtime --------
  FROM node:24-alpine AS runtime
  WORKDIR /app
  ENV NODE_ENV=production
  
  RUN corepack enable && corepack prepare pnpm@latest --activate
  
  # Copy only what’s needed
  COPY --from=build /app/dist ./dist
  COPY --from=build /app/prisma ./prisma
  COPY package.json pnpm-lock.yaml ./
  
  # Install only production deps
  RUN pnpm install --prod --frozen-lockfile && pnpm exec prisma generate
  
  COPY docker-entrypoint.sh ./docker-entrypoint.sh
  RUN chmod +x docker-entrypoint.sh
  
  ENV PORT=8000
  EXPOSE 8000
  
  ENTRYPOINT ["./docker-entrypoint.sh"]
  CMD ["node", "dist/server.js"]
  