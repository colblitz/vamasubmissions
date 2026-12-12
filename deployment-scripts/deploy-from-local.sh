#!/bin/bash
# One-command deploy from the development machine (no passphrase prompts, nothing to do on the server by hand).
#
#   deployment-scripts/deploy-from-local.sh            # deploy master
#   deployment-scripts/deploy-from-local.sh --seed     # first use only: mark every migration in the repo as already applied
#
# 1. refuses to run with uncommitted changes or off master
# 2. pushes master to GitHub and to the server (branch "incoming", fast-forward only; the server's own GitHub key has a
#    passphrase, so it cannot pull on its own)
# 3. on the server: pg_dump (kept: the last 10 pre-deploy dumps), runs the migrations that have not been applied yet
#    (tracked in the table schema_migrations, stops on the first error), installs requirements, builds the frontend,
#    publishes it to nginx (the old build is kept as ~/www-backup-<time>), restarts the backend, checks /health
# Roll back: git reset --hard <old commit> on the server, restore the dump from ~/vamasubmissions-backups, run this again.
set -euo pipefail
cd "$(dirname "$0")/.."
SERVER=deploy@vama
SEED=0
[ "${1:-}" = "--seed" ] && SEED=1

[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "uncommitted changes: commit first"; exit 1; }
[ "$(git rev-parse --abbrev-ref HEAD)" = master ] || { echo "not on master"; exit 1; }

echo "== push"
git push origin master
git push "$SERVER:vamasubmissions" master:refs/heads/incoming

echo "== deploy on the server"
ssh -o BatchMode=yes "$SERVER" bash -s -- "$SEED" <<'REMOTE'
set -euo pipefail
SEED="$1"
APP=~/vamasubmissions
TS=$(date +%Y%m%d-%H%M%S)
cd $APP
PREV=$(git rev-parse HEAD)
git merge --ff-only incoming
echo "commit: $(git log -1 --oneline)"

mkdir -p ~/vamasubmissions-backups
nice sudo -n -u postgres pg_dump --no-owner --no-acl vamasubmissions > ~/vamasubmissions-backups/pre-deploy-$TS.sql
ls -t ~/vamasubmissions-backups/pre-deploy-*.sql | tail -n +11 | xargs -r rm -f

PSQL="sudo -n -u postgres psql -q -v ON_ERROR_STOP=1 -d vamasubmissions"
$PSQL -c "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT NOW())"
for f in $(ls backend/alembic/versions/*.sql | sort); do
  n=$(basename $f)
  if [ "$($PSQL -At -c "SELECT 1 FROM schema_migrations WHERE name = '$n'")" = 1 ]; then continue; fi
  if [ "$SEED" = 1 ]; then echo "seed $n"; else echo "migrate $n"; $PSQL -f $f; fi
  $PSQL -c "INSERT INTO schema_migrations (name) VALUES ('$n')"
done

cd backend && source venv/bin/activate && pip install -r requirements.txt --quiet
cd ../frontend && npm install --silent && nice npm run build 2>&1 | grep "built in"
sudo -n cp -a /var/www/vamarequests ~/www-backup-$TS
ls -dt ~/www-backup-* | tail -n +4 | xargs -r sudo -n rm -rf
sudo -n rm -rf /var/www/vamarequests/*
sudo -n cp -r dist/* /var/www/vamarequests/
sudo -n systemctl restart vamasubmissions-backend
sleep 4
curl -fs localhost:8000/health && echo " healthy (previous commit: $PREV)"
REMOTE
