#!/usr/bin/env bash
set -euo pipefail

command -v brew >/dev/null || { echo "Install Homebrew first: https://brew.sh" >&2; exit 1; }

install() {
  local tool="$1" formula="$2"
  if command -v "$tool" >/dev/null; then
    echo "ok: $tool"
  else
    brew install "$formula"
  fi
}

install ant anthropics/tap/ant
install gh gh
install jq jq
install acli atlassian/acli/acli

at_least() {
  [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | head -1)" = "$2" ]
}

missing=0
node_version=$(node --version 2>/dev/null | tr -d v || true)
if [ -n "$node_version" ] && at_least "$node_version" 24.15.0; then
  echo "ok: node $node_version"
else
  echo "missing: Node 24.15 or newer (found: ${node_version:-none}). Install it with nvm (https://github.com/nvm-sh/nvm): nvm install 24"
  missing=1
fi

npm_version=$(npm --version 2>/dev/null || true)
if [ -n "$npm_version" ] && at_least "$npm_version" 12.0.0; then
  echo "ok: npm $npm_version"
else
  echo "missing: npm 12 (found: ${npm_version:-none}). Install it with: npm install -g npm@12"
  missing=1
fi

cat <<LOGINS

Then log in, if you have not already:
  ant auth login               (select the project's workspace, after step 7)
  gh auth login
  gh auth setup-git            (so git can clone the private template repository)
  acli jira auth login
  npx eas-cli@latest login
LOGINS

exit "$missing"
