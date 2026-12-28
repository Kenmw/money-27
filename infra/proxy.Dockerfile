FROM golang:1.27.5-alpine AS builder
WORKDIR /build
RUN go mod init fin.local/proxy && \
    go get github.com/caddyserver/caddy/v2/cmd/caddy@v2.11.9 \
      golang.org/x/net@v0.64.0 github.com/klauspost/compress@v1.20.2 && \
    go mod verify && \
    CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /caddy github.com/caddyserver/caddy/v2/cmd/caddy

FROM caddy:2.11.9-alpine
RUN apk upgrade --no-cache
COPY --from=builder /caddy /usr/bin/caddy
RUN caddy version
