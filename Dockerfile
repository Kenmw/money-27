FROM node:24.22.3-bookworm-slim AS build
WORKDIR /app
COPY . .
RUN --mount=type=cache,target=/root/.npm npm ci && npm run build && npm prune --omit=dev
FROM node:24.22.3-bookworm-slim
WORKDIR /app
COPY --chmod=755 --from=build /app /app
USER 10001:10001
CMD ["node","apps/api/server.ts"]
