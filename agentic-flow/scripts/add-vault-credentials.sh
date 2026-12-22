#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 0 ]; then
  cat >&2 <<USAGE
Usage: $0

Asks for each secret, without showing it, and adds it to the vaults that need it.
Run it once, after "ant apply" created the vaults.
An API key that one ticket needs (like THE_ONE_API_KEY) is added by hand, see https://kiss-my-code.github.io/lotr-lore-poc/first-ticket.html.
USAGE
  exit 1
fi

cd "$(dirname "$0")/.."

vault_id() {
  jq -er --arg path "$1" '.resources[$path].id' claude-lock.json
}

dispatcher=$(vault_id ./vaults/dispatcher.yaml)
coach=$(vault_id ./vaults/coach.yaml)
build=$(vault_id ./vaults/build.yaml)
releaser=$(vault_id ./vaults/releaser.yaml)

umask 077
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
trap 'exit 1' INT TERM
chmod 700 "$work"

ask() {
  local file="$1" label="$2" value
  read -rsp "$label: " value
  echo
  [ -n "$value" ] || { echo "$label is empty" >&2; exit 1; }
  printf '%s' "$value" > "$work/$file"
}

ask anthropic_key "Anthropic API key (step 7)"
ask gh_token "GitHub fine-grained token of the agents' account"
ask expo_token "Expo robot token (step 4)"
ask dd_sat "Datadog Service Access Token (step 5)"
read -rp "Jira email (step 6): " jira_email
[ -n "$jira_email" ] || { echo "Jira email is empty" >&2; exit 1; }
ask jira_token "Jira API token (step 6)"

printf 'x-access-token:%s' "$(cat "$work/gh_token")" | base64 | tr -d '\n' > "$work/gh_git_basic"
printf '%s:%s' "$jira_email" "$(cat "$work/jira_token")" | base64 | tr -d '\n' > "$work/jira_basic"
cd "$work"

add() {
  local vault="$1" name="$2" variable="$3" file="$4" hosts="$5"
  ant beta:vaults:credentials create --vault-id "$vault" --transform display_name -r <<YAML
display_name: $name
auth: {type: environment_variable, secret_name: $variable, secret_value: "@./$file", networking: {type: limited, allowed_hosts: [$hosts]}, injection_location: {header: true}}
YAML
}

add "$dispatcher" "Anthropic key for the Dispatcher" ANTHROPIC_API_KEY anthropic_key "api.anthropic.com"
add "$dispatcher" "GitHub API token" GH_TOKEN gh_token "api.github.com"
add "$dispatcher" "GitHub git Basic auth" GH_GIT_BASIC gh_git_basic "github.com"
add "$dispatcher" "Jira Basic auth (scoped token)" JIRA_BASIC_AUTH jira_basic "api.atlassian.com"
add "$dispatcher" "Expo robot token" EXPO_TOKEN expo_token "api.expo.dev"

add "$coach" "Jira Basic auth (scoped token)" JIRA_BASIC_AUTH jira_basic "api.atlassian.com"

add "$build" "GitHub API token" GH_TOKEN gh_token "api.github.com, uploads.github.com"
add "$build" "GitHub git Basic auth" GH_GIT_BASIC gh_git_basic "github.com"
add "$build" "Jira Basic auth (scoped token)" JIRA_BASIC_AUTH jira_basic "api.atlassian.com"
add "$build" "Expo robot token" EXPO_TOKEN expo_token "api.expo.dev, expo.dev"

add "$releaser" "GitHub API token" GH_TOKEN gh_token "api.github.com"
add "$releaser" "Jira Basic auth (scoped token)" JIRA_BASIC_AUTH jira_basic "api.atlassian.com"
add "$releaser" "Datadog Service Access Token" DD_SAT dd_sat "api.datadoghq.com"
add "$releaser" "GitHub git Basic auth" GH_GIT_BASIC gh_git_basic "github.com"
add "$releaser" "Expo robot token" EXPO_TOKEN expo_token "api.expo.dev, expo.dev"
