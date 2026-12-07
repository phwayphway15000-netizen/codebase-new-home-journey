#!/bin/sh
# LOCAL TEST ONLY: throwaway PostgreSQL + PostgREST + sign-in stand-in + second dev server. Never touches the shared backend.
# All commands run with a cleaned environment so no shared-database variable can leak in.
set -eu
R=/tmp/local; HERE=$(cd "$(dirname "$0")" && pwd); PROJ=$(cd "$HERE/../.." && pwd)
PGB=${PG_BIN:-/usr/bin}; PORT=54329
C="env -i PATH=$PATH HOME=/tmp/local LANG=C.UTF-8"
mkdir -p $R; chmod 777 $R
if [ ! -d $R/pg ]; then su lovable -s /bin/sh -c "$C $PGB/initdb -D $R/pg -U postgres -A trust >/dev/null"; fi
su lovable -s /bin/sh -c "$C $PGB/pg_ctl -D $R/pg status >/dev/null 2>&1" || su lovable -s /bin/sh -c "$C $PGB/pg_ctl -D $R/pg -o '-p $PORT -c listen_addresses=127.0.0.1 -k $R' -l $R/pg.log -w start"
P="$C $PGB/psql -v ON_ERROR_STOP=1 -q -h 127.0.0.1 -p $PORT -U postgres"
$P -d postgres -c 'DROP DATABASE IF EXISTS lms WITH (FORCE)' -c 'CREATE DATABASE lms'
P="$P -d lms"
$P -f $HERE/stubs.sql
M=$PROJ/drizzle/migrations
for f in $(ls $M | grep "\.sql$" | sort); do
  case $f in
   0021*) $P -c "INSERT INTO auth.users(id,email,email_confirmed_at) VALUES('8dffb780-59db-4e90-b521-0412200d5b46','thawzinaung107@gmail.com',now()),('2cf882bb-1c9c-4ea2-9e5f-36a8017380fc','collin@myanants.com',now()); INSERT INTO team_super_admins VALUES('8dffb780-59db-4e90-b521-0412200d5b46'),('2cf882bb-1c9c-4ea2-9e5f-36a8017380fc'); INSERT INTO team_access_config VALUES(true,false);";;
   0023*) $P -c "UPDATE team_access_config SET enabled=true";;
  esac
  $P -f $M/$f >/dev/null
done
$P -f $HERE/seed.sql
$P -c "NOTIFY pgrst, 'reload schema'"
echo "local database ready on 127.0.0.1:$PORT"
