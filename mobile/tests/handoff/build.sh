#!/usr/bin/env bash
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${TOWN_RUNNER:-}" == github-hosted && "${TOWN_DEMO:-}" == loopback ]]
cd "$GITHUB_WORKSPACE"
node build-town-cache.mjs --check
if [[ "$1" == android ]] && ! command -v convert >/dev/null;then
  sudo apt-get update -qq
  sudo apt-get install -y --no-install-recommends imagemagick
fi
mkdir "$RUNNER_TEMP/demo"
cp -R mobile/. "$RUNNER_TEMP/demo/"
cd "$RUNNER_TEMP/demo"
npm ci --ignore-scripts --no-audit --no-fund
bash scripts/prepare.sh "$GITHUB_WORKSPACE"
node tests/handoff/stage.mjs "$1"
if [[ "$1" == android ]]; then
  export JAVA_HOME="$JAVA_HOME_21_X64"
  export PATH="$JAVA_HOME/bin:$PATH"
  cd android
  ./gradlew --no-daemon -Pandroid.builder.sdkDownload=false :app:assembleDebug
  cp app/build/outputs/apk/debug/app-debug.apk ..
else
  bash scripts/ios-simulator.sh build
fi
