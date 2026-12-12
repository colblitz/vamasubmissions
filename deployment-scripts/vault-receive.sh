#!/bin/bash
# Forced command of the patreon-vault sync key (see backend/scripts/vault_receive.py and docs/TAGS.md).
cd "$(dirname "$0")/../backend" || exit 1
source venv/bin/activate
exec nice -n 10 ionice -c2 -n7 python scripts/vault_receive.py
