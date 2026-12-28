FROM node:24.22.3-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --offline

# Ship the runtime only. The package manager, compilers and build tooling stay out.
FROM debian:trixie-slim
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y && \
    apt-get install -y --no-install-recommends ca-certificates libstdc++6 && apt-get clean
COPY --from=build /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=build /app /app
USER 10001:10001
RUN node --input-type=module -e "await import('argon2'); await import('sharp')"
CMD ["node","apps/api/server.ts"]
