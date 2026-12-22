#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Usage: GH_TOKEN=\$(gh auth token --user <login>) $0 <owner>/<repo>" >&2
  exit 1
fi

repo="$1"
cd "$(dirname "$0")/.."

gh repo view "$repo" >/dev/null 2>&1 ||
  (cd .. && gh repo create "$repo" --private --source . --push)

gh api -X PATCH "repos/$repo" \
  -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false \
  -F allow_auto_merge=true -F delete_branch_on_merge=true -F has_issues=true \
  --jq '{allow_squash_merge, allow_auto_merge, delete_branch_on_merge, has_issues}'

ruleset=$(jq -er .name github/ruleset.json)
ruleset_id=$(gh api "repos/$repo/rulesets?includes_parents=false" | jq -r --arg name "$ruleset" '.[] | select(.name == $name) | .id')
if [ -n "$ruleset_id" ]; then
  gh api -X PUT "repos/$repo/rulesets/$ruleset_id" --input github/ruleset.json --jq '{id, name, enforcement}'
else
  gh api -X POST "repos/$repo/rulesets" --input github/ruleset.json --jq '{id, name, enforcement}'
fi

code_owners=$(awk '$1 == "*" { for (i = 2; i <= NF; i++) print substr($i, 2) }' ../CODEOWNERS | jq -R . | jq -sc .)
[ "$code_owners" != "[]" ] || { echo "CODEOWNERS has no * line" >&2; exit 1; }
jq -n --argjson users "$code_owners" \
  '{required_status_checks: null, enforce_admins: true, required_pull_request_reviews: null, restrictions: {users: $users, teams: [], apps: []}}' |
  gh api -X PUT "repos/$repo/branches/main/protection" --input - \
    --jq '{enforce_admins: .enforce_admins.enabled, can_merge: [.restrictions.users[].login]}'

gh label create risk:low --repo "$repo" --color 0e8a16 --force
gh label create risk:medium --repo "$repo" --color fbca04 --force
gh label create risk:high --repo "$repo" --color d93f0b --force
gh label create flow-dashboard --repo "$repo" --color 5319e7 --force

gh release view demos --repo "$repo" >/dev/null 2>&1 ||
  gh release create demos --repo "$repo" --prerelease --title "Flow demos" \
    --notes "Demo videos and screenshots recorded by Adversarial QA."
