#!/usr/bin/env bash
# Fresh, disposable mobile build directory. Never replace a developer's native edits.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -e ios || -e android ]]; then
  echo "Use a fresh build directory. Existing native projects were left untouched." >&2
  exit 1
fi
export CI=true CAPACITOR_TELEMETRY_DISABLED=1
node scripts/configure-auth.mjs plan --source "${1:-..}"
node scripts/bundle-web.mjs --source "${1:-..}"
node node_modules/@capacitor/cli/bin/capacitor add ios --packagemanager SPM
node node_modules/@capacitor/cli/bin/capacitor add android
node scripts/configure-auth.mjs apply --source "${1:-..}"
node node_modules/@capacitor/cli/bin/capacitor sync
node scripts/configure-auth.mjs finalize --source "${1:-..}"
# An SDK on the build Mac can make Capacitor create a machine-specific file.
if [[ -f android/local.properties ]]; then
  mv android/local.properties .tmp/android-local.properties
fi
node scripts/native-branding.mjs
node scripts/check.mjs
