#!/usr/bin/env bash
# Run only against fresh simulators and the isolated demo project.
set -euo pipefail
[[ "${TOWN_DEMO:-}" == loopback && "${TOWN_RUNNER:-}" == github-hosted && "${FIRESTORE_EMULATOR_HOST:-}" == 127.0.0.1:18088 && "${FIREBASE_AUTH_EMULATOR_HOST:-}" == 127.0.0.1:19099 ]]
home="$GITHUB_WORKSPACE/mobile"
app=io.github.citrus13.tailtown
mkdir -p "$RUNNER_TEMP/screens"
if [[ "$1" == android ]]; then
  source "$home/scripts/android-avd.sh"
  device reverse tcp:19099 tcp:19099
  device reverse tcp:18088 tcp:18088
  device install -t "$RUNNER_TEMP/demo/app-debug.apk"
  launch(){ device shell am start -W -n "$app/.MainActivity"; }
  state(){ device exec-out run-as "$app" cat cache/transfer.txt 2>/dev/null | tr -d '\r\n'; }
  shot(){ device exec-out screencap -p > "$RUNNER_TEMP/screens/android-$1.png"; }
  terminate(){ device shell am force-stop "$app"; }
else
  [[ "$1" == ios && -n "$TOWN_PHONE" ]]
  data=$(xcrun simctl get_app_container "$TOWN_PHONE" "$app" data)
  launch(){ xcrun simctl launch "$TOWN_PHONE" "$app"; }
  state(){ cat "$data/Library/Caches/transfer.txt" 2>/dev/null; }
  shot(){ xcrun simctl io "$TOWN_PHONE" screenshot "$RUNNER_TEMP/screens/ios-$1.png"; }
  terminate(){ xcrun simctl terminate "$TOWN_PHONE" "$app"; }
fi
await_state(){
  local target=$1 result='' last='' verified=false
  for i in {1..180}; do
    sleep 2
    result=$(state || true)
    if [[ "$result" != "$last" ]]; then echo "Device status: ${result:0:100}";last=$result;fi
    if [[ "$result" == VERIFY && "$verified" == false ]]; then
      node "$home/tests/handoff/host.mjs" verify
      verified=true
    fi
    if [[ "$result" == "$target" ]]; then return 0;fi
    if [[ "$result" == FAIL-* ]];then break;fi
  done
  shot failed
  echo "Did not reach $target"
  return 1
}
if [[ "$1" != "$TOWN_SOURCE" ]];then
  node "$home/tests/handoff/host.mjs" imported
fi
launch
await_state RESTORED
node "$home/tests/handoff/host.mjs" check
shot account
terminate
launch
await_state PASS
sleep 3
shot memoir
node "$home/tests/handoff/host.mjs" check
terminate
echo "PASS $1 native cold restart, matching profile, restored diary rendered in the memoir"
if [[ "$1" != "$TOWN_SOURCE" ]];then
  launch
  await_state REMOVED
  node "$home/tests/handoff/host.mjs" removed
  terminate
fi
