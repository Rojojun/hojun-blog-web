#!/bin/bash
set -eu
su-exec nginx node server.mjs &
renderer=$!
nginx -g 'daemon off;' &
proxy=$!
trap 'kill -TERM "$renderer" "$proxy" 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT
wait -n
exit 1
