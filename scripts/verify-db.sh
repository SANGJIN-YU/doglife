#!/usr/bin/env bash
# 로컬 PostgreSQL에서 마이그레이션과 DB 검사를 돌린다. 한 단계라도 실패하면 0이 아닌 코드로 끝난다.
# 접속 정보는 PGHOST/PGPORT/PGUSER 환경변수로 준다.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${VERIFY_DB:-doglife_verify}"
psql -q -v ON_ERROR_STOP=1 -d postgres -c "DROP DATABASE IF EXISTS ${DB}" -c "CREATE DATABASE ${DB}"
psql -q -v ON_ERROR_STOP=1 -d "$DB" \
  -f supabase/tests/stubs.sql \
  -f supabase/migrations/0001_game_core.sql \
  -f supabase/migrations/0003_breed_select.sql \
  -f supabase/tests/0001_game_core_test.sql
echo "db verification passed: ${DB}"
