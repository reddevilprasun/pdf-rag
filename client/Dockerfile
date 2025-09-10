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
  
  # -------- Build (Next.js) --------
  FROM node:24-alpine AS build
  WORKDIR /app
  RUN corepack enable && corepack prepare pnpm@latest --activate
  COPY --from=deps /app/node_modules ./node_modules
  COPY package.json pnpm-lock.yaml ./
  
  # Copy source files
  COPY next.config.* postcss.config.* tailwind.config.* tsconfig.json ./
  COPY public ./public
  COPY src ./src
  
  # Build-time envs for Next.js
  ARG NEXT_PUBLIC_BACKEND_URL
  ARG NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  ENV NEXT_PUBLIC_BACKEND_URL=${NEXT_PUBLIC_BACKEND_URL}
  ENV NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
  
  RUN pnpm run build
  
  # -------- Runtime --------
  FROM node:24-alpine AS runtime
  WORKDIR /app
  ENV NODE_ENV=production
  ENV NEXT_TELEMETRY_DISABLED=1
  
  RUN corepack enable && corepack prepare pnpm@latest --activate
  
  # Copy only what’s needed
  COPY --from=build /app/.next ./.next
  COPY --from=build /app/public ./public
  COPY package.json pnpm-lock.yaml ./
  
  # Install only production deps
  RUN pnpm install --prod --frozen-lockfile
  
  EXPOSE 3000
  ENV PORT=3000
  
  CMD ["pnpm", "start"]
  