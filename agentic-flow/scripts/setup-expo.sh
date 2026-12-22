#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Usage: $0 <project id>" >&2
  exit 1
fi

cd "$(dirname "$0")/../.."

npx eas-cli@latest init --id "$1"
owner=$(jq -r '.expo.owner // empty' app.json)
[ -n "$owner" ] || { echo "app.json has no expo.owner after eas init" >&2; exit 1; }
echo "Expo owner in app.json: $owner. The paid EAS plan must be on this account."

npx --yes eas-cli@latest simulator:availability --json
npx eas-cli@latest build --profile development --platform ios --non-interactive --no-wait
