#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${TOWN_RUNNER:-}" == github-hosted && "${TOWN_DEMO:-}" == loopback ]]
if [[ "$1" == android ]];then
  export JAVA_HOME="$JAVA_HOME_21_X64"
  run="bash '$GITHUB_WORKSPACE/mobile/tests/handoff/watch.sh' android"
else
  [[ "$1" == ios ]]
  export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
  run="bash '$GITHUB_WORKSPACE/mobile/scripts/ios-simulator.sh' cloud"
  target="$RUNNER_TEMP/Derived/Build/Products/Debug-iphonesimulator"
  test -x "$target/App.app/App"
fi
if [[ "$1" == "$TOWN_SOURCE" ]];then
  [[ ! -e "$RUNNER_TEMP/demo-data" ]]
  args=(--export-on-exit "$RUNNER_TEMP/demo-data")
else
  [[ -f "$RUNNER_TEMP/demo-data/firebase-export-metadata.json" ]]
  args=(--import "$RUNNER_TEMP/demo-data")
fi
export PATH="$JAVA_HOME/bin:$PATH"
export FIREBASE_CLI_DISABLE_UPDATE_CHECK=true
npm install --prefix "$RUNNER_TEMP/tools" --ignore-scripts --no-audit --no-fund firebase-tools@15.39.0
cd "$GITHUB_WORKSPACE/backend"
"$RUNNER_TEMP/tools/node_modules/.bin/firebase" emulators:exec --project demo-tail-town --only auth,firestore "${args[@]}" "$run"
