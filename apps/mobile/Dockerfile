# Expo web for local Docker demos. Build from repo root.
FROM node:22-bookworm-slim
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/tokens/package.json ./packages/tokens/
COPY apps/mobile/package.json ./apps/mobile/
RUN pnpm install --frozen-lockfile --filter @hireasian/mobile...
COPY packages/tokens ./packages/tokens
COPY apps/mobile ./apps/mobile
WORKDIR /repo/apps/mobile
ENV EXPO_PUBLIC_API_URL=http://localhost:8000 \
    CI=1
EXPOSE 8081
CMD ["pnpm", "exec", "expo", "start", "--web", "--port", "8081", "--host", "lan"]
