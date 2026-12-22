#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 0 ]; then
  cat >&2 <<USAGE
Usage: $0

Replaces every LOTR value in agentic-flow/ (but not in scripts/) with the project's values.
Run it after setup-github.sh and setup-expo.sh.
USAGE
  exit 1
fi

cd "$(dirname "$0")/.."

fail() {
  echo "$1" >&2
  exit 1
}

read_repository() {
  local url
  url=$(git remote get-url origin) || fail "No origin remote. Run scripts/setup-github.sh first."
  [[ "$url" =~ ^(https://([^@/]+@)?github\.com/|ssh://git@github\.com/|git@[^:/]+:)([^/]+/[^/]+)$ ]] ||
    fail "origin is not a GitHub repository: $url"
  printf '%s' "${BASH_REMATCH[3]%.git}"
}

read_app_value() {
  jq -er "$1 // empty" ../app.json || fail "app.json has no $1. $2"
}

read_datadog_value() {
  local label="$1" pattern="$2"
  node - ../src/observability/datadog-configuration.ts "$label" "$pattern" <<'JS'
const [file, label, pattern] = process.argv.slice(2);
const match = new RegExp(pattern).exec(require('node:fs').readFileSync(file, 'utf8'));
if (match === null) {
  console.error(`${file} has no ${label}`);
  process.exit(1);
}
process.stdout.write(match[1]);
JS
}

ask() {
  local label="$1" value=""
  read -rp "$label: " value || true
  [ -n "$value" ] || fail "$label is empty"
  printf '%s' "$value"
}

REPOSITORY=$(read_repository)
SCHEME=$(read_app_value .expo.scheme "Run scripts/new-project.sh first.")
BUNDLE_IDENTIFIER=$(read_app_value .expo.ios.bundleIdentifier "Run scripts/new-project.sh first.")
EXPO_OWNER=$(read_app_value .expo.owner "Run scripts/setup-expo.sh first.")
DATADOG_APPLICATION_ID=$(read_datadog_value "RUM application ID" "applicationId: '([^']+)'")
DATADOG_ENV=$(read_datadog_value "env value" "DatadogProviderConfiguration\\(\\s*'[^']*',\\s*'([^']+)'")

JIRA_SITE=$(ask "Jira site (the <site> of <site>.atlassian.net)")
JIRA_CLOUD_ID=$(ask "Jira cloud ID")
JIRA_KEY=$(ask "Jira project key")
FLAG_ENVIRONMENT=$(ask "Datadog flag environment name")
TIME_ZONE=$(ask "Time zone (like America/Halifax)")
PREFIX=$(ask "Prefix for agent, environment, vault and skill names")

export REPOSITORY SCHEME BUNDLE_IDENTIFIER EXPO_OWNER DATADOG_APPLICATION_ID DATADOG_ENV
export JIRA_SITE JIRA_CLOUD_ID JIRA_KEY FLAG_ENVIRONMENT TIME_ZONE PREFIX

node - <<'JS'
const fs = require('node:fs');
const path = require('node:path');

const value = process.env;
const [owner, name] = value.REPOSITORY.split('/');
const branchKey = `${value.JIRA_KEY.toLowerCase()}-`;

const replacements = [
  ['owner:"kiss-my-code",name:"lotr-lore-poc"', `owner:"${owner}",name:"${name}"`],
  ['kiss-my-code/lotr-lore-poc', value.REPOSITORY],
  ['your-site.atlassian.net', `${value.JIRA_SITE}.atlassian.net`],
  ['8bf8a389-cabe-48d1-99b7-c88b15b3b382', value.JIRA_CLOUD_ID],
  ['ced52ea6-5edb-408c-8d3e-f88afc8197be', value.DATADOG_APPLICATION_ID],
  ['com.kissmycode.lotrlorepoc', value.BUNDLE_IDENTIFIER],
  ['lotrlorepoc', value.SCHEME],
  ['na-d-ias-demos', value.EXPO_OWNER],
  ['America/Halifax', value.TIME_ZONE],
  ['POC Mobile', value.FLAG_ENVIRONMENT],
  ['poc-mobile', value.DATADOG_ENV],
  ['lotr-', branchKey, '(?=\\d|<)'],
  ['LOTR', value.JIRA_KEY],
  ['lotr', value.PREFIX],
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const longestFirst = (first, second) => second[0].length - first[0].length;

const newValues = replacements.map(([, to]) => [to, to]);
const rules = [...newValues, ...replacements].sort(longestFirst);
const anyRule = new RegExp(rules.map(([from, , lookahead = '']) => `(${escape(from)}${lookahead})`).join('|'), 'g');
const replace = (text) =>
  text.replace(anyRule, (...match) => rules[match.slice(1, rules.length + 1).findIndex((group) => group !== undefined)][1]);

const filesIn = (folder) =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    if (file === 'scripts' || file === 'claude-lock.json' || entry.name === 'node_modules') return [];
    return entry.isDirectory() ? filesIn(file) : [file];
  });

for (const file of filesIn('.')) {
  const text = fs.readFileSync(file, 'utf8');
  const replaced = replace(text);
  if (replaced !== text) fs.writeFileSync(file, replaced);
}

for (const skill of ['jira', 'github', 'datadog-flags']) {
  const from = path.join('skills', `${skill}-lotr`);
  const to = path.join('skills', `${skill}-${value.PREFIX}`);
  if (from !== to && fs.existsSync(from)) fs.renameSync(from, to);
}

const everyNewValue = new RegExp(
  newValues
    .sort(longestFirst)
    .map(([to]) => escape(to))
    .join('|'),
  'g',
);
const anyOldValue = new RegExp(
  [
    'lotr',
    'kiss-my-code',
    'kissmycode',
    'your-site',
    '8bf8a389-cabe-48d1-99b7-c88b15b3b382',
    'ced52ea6-5edb-408c-8d3e-f88afc8197be',
    'na-d-ias-demos',
    'America/Halifax',
    'POC Mobile',
    'poc-mobile',
  ]
    .map(escape)
    .join('|'),
  'i',
);

const leftovers = filesIn('.').flatMap((file) =>
  fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, index) =>
      anyOldValue.test(line.replace(everyNewValue, ' ')) ? [`agentic-flow/${file}:${index + 1}: ${line.trim()}`] : [],
    ),
);

if (leftovers.length > 0) {
  console.error(`These lines still hold an old value. Check them:\n${leftovers.join('\n')}`);
  process.exit(1);
}
console.log('agentic-flow/ has no old value left.');
JS
