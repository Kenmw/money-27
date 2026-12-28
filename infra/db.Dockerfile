FROM postgres:17-alpine
# The official entrypoint uses gosu only to drop privileges to postgres.
RUN apk upgrade --no-cache && apk add --no-cache su-exec && \
    test -x /sbin/su-exec && ln -sf /sbin/su-exec /usr/local/bin/gosu
