#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Usage: ANTHROPIC_API_KEY=... $0 LOTR-<number>" >&2
  exit 1
fi

ticket="$1"
cd "$(dirname "$0")/.."

resource_id() {
  node -e 'console.log(require("./claude-lock.json").resources[process.argv[1]].id)' "$1"
}

session_id=$(ant beta:sessions create --transform id -r <<YAML
agent: $(resource_id ./agents/coach.md)
environment_id: $(resource_id ./environments/coach.yaml)
vault_ids: [$(resource_id ./vaults/coach.yaml)]
title: Coach $ticket
metadata: {ticket: "$ticket", step: revise-plan}
budget: {type: limit, max_list_cost: {amount: "300", currency: USD}}
YAML
)

ant beta:sessions:events send --session-id "$session_id" --transform 'data.0.type' -r >/dev/null <<YAML
events:
  - type: user.message
    content:
      - type: text
        text: "Run the Revise plan step for $ticket."
YAML

echo "$session_id"
