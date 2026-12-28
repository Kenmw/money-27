FROM postgres:17-alpine AS patched
# The official entrypoint uses gosu only to drop privileges to postgres.
RUN apk upgrade --no-cache && apk add --no-cache su-exec && \
    test -x /sbin/su-exec && cp /sbin/su-exec /usr/local/bin/gosu && \
    cmp /usr/local/bin/gosu /sbin/su-exec && test "$(gosu postgres id -un)" = postgres

# Export only the patched filesystem so the superseded Go binary is absent
# from every shipped layer. Retain the official PostgreSQL 17 runtime defaults.
FROM scratch
COPY --from=patched / /
ENV LANG=en_US.utf8 PG_MAJOR=17 PGDATA=/var/lib/postgresql/data
RUN cmp /usr/local/bin/gosu /sbin/su-exec && postgres --version
VOLUME /var/lib/postgresql/data
EXPOSE 5432
STOPSIGNAL SIGINT
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["postgres"]
