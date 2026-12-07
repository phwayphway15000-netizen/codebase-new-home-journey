#!/bin/sh
# LOCAL TEST ONLY: starts PostgREST, the sign-in stand-in and a second dev server (port 8090) wired only to the local database.
set -eu
R=/tmp/local; HERE=$(cd "$(dirname "$0")" && pwd); PROJ=$(cd "$HERE/../.." && pwd)
: "${PG_BIN:?}" "${POSTGREST_BIN:?}" "${LOCAL_QA_PASSWORD:?}"
C="env -i PATH=$PATH HOME=$HOME LANG=C.UTF-8"
cd $R
nohup $C PG_BIN=$PG_BIN LOCAL_QA_PASSWORD=$LOCAL_QA_PASSWORD bun $HERE/gateway.ts > $R/gateway.out 2>&1 &
i=0; until [ -s $R/jwks.json ] && [ -s $R/service.jwt ]; do i=$((i+1)); [ $i -gt 50 ] && exit 1; sleep 0.2; done
printf 'db-uri = "postgres://authenticator:local-only@127.0.0.1:54329/lms"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "@%s/jwks.json"\nserver-host = "127.0.0.1"\nserver-port = 54330\n' $R > $R/postgrest.conf
nohup $C $POSTGREST_BIN $R/postgrest.conf > $R/postgrest.out 2>&1 &
cd $PROJ
nohup $C SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_PUBLISHABLE_KEY=sb_publishable_local VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_local VITE_SUPABASE_PROJECT_ID=local SUPABASE_PROJECT_ID=local SUPABASE_SERVICE_ROLE_KEY=$(cat $R/service.jwt) bunx vite dev --port 8090 --strictPort > $R/dev.out 2>&1 &
echo started
