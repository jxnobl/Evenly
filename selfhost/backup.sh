#!/bin/sh
# Nightly backup of the self-hosted Evenly database and uploaded QR images.
# Run on the server from the supabase-project folder, or let cron do it (see README).
# Keeps the last 14 days. Copy the backups off the server now and then:
# a backup on the same disk won't survive losing the server.
set -eu

cd "$(dirname "$0")"
mkdir -p backups
stamp=$(date +%Y-%m-%d_%H%M)

docker exec supabase-db pg_dump -U postgres -d postgres -Fc > "backups/db_$stamp.dump"
tar -czf "backups/storage_$stamp.tar.gz" -C volumes storage

find backups -type f -mtime +14 -delete
echo "Backup written: backups/db_$stamp.dump, backups/storage_$stamp.tar.gz"
