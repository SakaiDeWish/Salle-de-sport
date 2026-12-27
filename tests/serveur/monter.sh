#!/bin/bash
# Reconstruit la base d'essai « carat » : bash tests/serveur/monter.sh (demande un Postgres local : PGHOST, PGPORT, PGUSER).
cd "$(dirname "$0")/../.."; psql -qc "drop database if exists ${1:-carat}" -c "create database ${1:-carat}" postgres 2>/dev/null
cat tests/serveur/faux-supabase.sql serveur/schema.sql serveur/club.sql serveur/club.sql | psql -q -v ON_ERROR_STOP=1 "${1:-carat}" 2>&1 | { ! grep -v "NOTICE\|skipping\|does not exist, skipping"; }
