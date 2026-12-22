#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Usage: $0 <folder>" >&2
  exit 1
fi

ask() {
  local label="$1" value=""
  read -rp "$label: " value || true
  [ -n "$value" ] || { echo "$label is empty" >&2; exit 1; }
  printf '%s' "$value"
}

write_app_config() {
  jq --arg name "$app_name" --arg slug "$slug" --arg scheme "$scheme" \
    --arg ios "$bundle_identifier" --arg android "$android_package" \
    'del(.expo.owner, .expo.extra.eas)
    | .expo.name = $name | .expo.slug = $slug | .expo.scheme = $scheme
    | .expo.ios.bundleIdentifier = $ios | .expo.android.package = $android' app.json > app.json.new
  mv app.json.new app.json
}

write_datadog_configuration() {
  node - src/observability/datadog-configuration.ts \
    pub118065c4e0a9a5144c53cbd786e5a3fe "$datadog_client_token" \
    poc-mobile "$datadog_env" \
    ced52ea6-5edb-408c-8d3e-f88afc8197be "$datadog_application_id" <<'JS'
const fs = require('node:fs');
const [file, ...values] = process.argv.slice(2);
let text = fs.readFileSync(file, 'utf8');
for (let index = 0; index < values.length; index += 2) {
  const from = `'${values[index]}'`;
  if (!text.includes(from)) throw new Error(`${from} is not in ${file}`);
  text = text.replace(from, () => `'${values[index + 1]}'`);
}
fs.writeFileSync(file, text);
JS
}

write_readme() {
  cat > README.md <<README
# $app_name

Made from the \`lotr-lore-poc\` template: https://kiss-my-code.github.io/lotr-lore-poc/
README
}

app_name=$(ask "App name")
slug=$(ask "Slug")
scheme=$(ask "Scheme")
bundle_identifier=$(ask "iOS bundle identifier")
android_package=$(ask "Android package")
datadog_client_token=$(ask "Datadog client token")
datadog_env=$(ask "Datadog env value")
datadog_application_id=$(ask "Datadog RUM application ID")

git clone --depth 1 https://github.com/kiss-my-code/lotr-lore-poc.git "$1"
cd "$1"
rm -rf .git
git init -b main

rm agentic-flow/claude-lock.json
write_app_config
write_datadog_configuration
write_readme

npm ci
npm run typecheck
npm run lint
npx jest

git add -A
git commit -m "Start from the lotr-lore-poc template"
