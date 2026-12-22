#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 0 ]; then
  cat >&2 <<USAGE
Usage: $0

Creates the agents, environments and vaults, asks for the secrets, then creates the Dispatcher deployment and pauses it.
Run it once, after set-project-values.sh.
USAGE
  exit 1
fi

cd "$(dirname "$0")/.."

resource_id() {
  jq -er --arg path "$1" '.resources[$path].id' claude-lock.json ||
    { echo "claude-lock.json has no ID for $1" >&2; exit 1; }
}

set_dispatcher_vault() {
  local vault file=deployments/dispatcher.yaml
  vault=$(resource_id ./vaults/dispatcher.yaml)
  grep -q '^vault_ids: ' "$file" || { echo "$file has no vault_ids line" >&2; exit 1; }
  sed "s/^vault_ids: .*/vault_ids: [$vault]/" "$file" > "$file.new"
  mv "$file.new" "$file"
}

ant apply --yes agents/*.md environments/*.yaml vaults/*.yaml
scripts/add-vault-credentials.sh

set_dispatcher_vault
ant apply --yes deployments/dispatcher.yaml
deployment=$(resource_id ./deployments/dispatcher.yaml)
ant beta:deployments pause --deployment-id "$deployment" --transform status -r

cat <<NEXT

The Dispatcher deployment is paused. Its ID: $deployment
Commit your changes and merge them into main. Then run it once:
  ant beta:deployments run --deployment-id $deployment
Check the "Flow dashboard" issue, then unpause it:
  ant beta:deployments unpause --deployment-id $deployment
NEXT
