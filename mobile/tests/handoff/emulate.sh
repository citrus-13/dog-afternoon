#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${TOWN_RUNNER:-}" == github-hosted && "${TOWN_DEMO:-}" == loopback ]]
if [[ "$1" == android ]];then
  export JAVA_HOME="$JAVA_HOME_21_X64"
  args=(--export-on-exit "$RUNNER_TEMP/demo-data")
  run="bash '$GITHUB_WORKSPACE/mobile/tests/handoff/watch.sh' android"
else
  [[ "$1" == ios && -f "$RUNNER_TEMP/demo-data/firebase-export-metadata.json" ]]
  export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
  args=(--import "$RUNNER_TEMP/demo-data")
  run="bash '$GITHUB_WORKSPACE/mobile/scripts/ios-simulator.sh' cloud"
  target="$RUNNER_TEMP/Derived/Build/Products/Debug-iphonesimulator"
  mkdir -p "$target"
  ditto -x -k "$RUNNER_TEMP/TailTown-iOS-Simulator.zip" "$target/"
  test -x "$target/App.app/App"
fi
export PATH="$JAVA_HOME/bin:$PATH"
export FIREBASE_CLI_DISABLE_UPDATE_CHECK=true
npm install --prefix "$RUNNER_TEMP/tools" --ignore-scripts --no-audit --no-fund firebase-tools@15.39.0
cd "$GITHUB_WORKSPACE/backend"
"$RUNNER_TEMP/tools/node_modules/.bin/firebase" emulators:exec --project demo-tail-town --only auth,firestore "${args[@]}" "$run"
