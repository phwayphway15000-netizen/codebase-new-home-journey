# Local test stack (never the shared backend)

Throwaway PostgreSQL built from `drizzle/migrations`, a local data API (PostgREST), a sign-in stand-in and a second
dev server on port 8090. Every identity is fake (`example.test`); the two pinned owner ids are local copies only.
All processes run with a cleaned environment, so shared-database variables cannot leak in.

```sh
export PG_BIN=<postgresql 16 bin dir>  POSTGREST_BIN=<postgrest binary>   # e.g. from `nix build nixpkgs#postgresql_16 nixpkgs#postgrest`
export LOCAL_QA_PASSWORD=<any 12+ characters>; echo "$LOCAL_QA_PASSWORD" > /tmp/local/qa-password
tests/local-stack/up.sh          # (re)creates the database: migrations + seed.sql
tests/local-stack/serve.sh       # data API :54330, gateway :54321, app :8090
python3 tests/local-stack/admin_e2e.py   # staff permissions, grant flows, payment paths, student phone flow
```

Limits: no email delivery (verified sign-up is inserted directly), no storage service (the storage rule is exercised
in SQL), no video provider (the player shows its unavailable state), no realtime.
