#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "${GITHUB_ACTIONS:-}" == "true" && "${TOWN_RUNNER:-}" == "github-hosted" ]]
app="$RUNNER_TEMP/Derived/Build/Products/Debug-iphonesimulator/App.app"
if [[ "$1" == build ]]; then
  xcodebuild -version
  xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$RUNNER_TEMP/Derived" \
    CODE_SIGNING_ALLOWED=NO ARCHS="$(uname -m)" ONLY_ACTIVE_ARCH=NO build -quiet
  test -x "$app/App"
  cmp www/town.js "$app/public/town.js"
  ditto -c -k --keepParent "$app" "$RUNNER_TEMP/TailTown-iOS-Simulator.zip"
  exit
fi
phone=$(xcrun simctl list devices available -j | python3 -c '
import sys, json, re
rows=json.load(sys.stdin)["devices"]
def key(k):return tuple(map(int,re.findall(r"\d+",k)))
# Prefer a compact iOS 18 model on low-memory hosted Macs. Newer hosts
# continue to run their available runtimes when iOS 18 is unavailable.
devices = [(k,d) for k in rows if ".iOS-" in k for d in rows[k] if d["name"].startswith("iPhone")]
def rank(item):
    k,d=item
    return (".iOS-18-" in k, d["name"].startswith("iPhone SE"), key(k))
k,d=max(devices,key=rank)
print(d["name"],k,file=sys.stderr)
print(d["udid"])
')
echo "Booting iPhone simulator"
xcrun simctl boot "$phone"
xcrun simctl bootstatus "$phone" -b
echo "Installing simulator build"
xcrun simctl install "$phone" "$app"
xcrun simctl get_app_container "$phone" io.github.citrus13.tailtown app
if [[ "$1" == cloud ]]; then
  [[ "${TOWN_DEMO:-}" == loopback ]]
  export TOWN_PHONE="$phone"
  bash tests/handoff/watch.sh ios
  exit
fi
xcrun simctl launch "$phone" io.github.citrus13.tailtown
sleep 25
# Require a live app as well as a screenshot so a crash back to SpringBoard
# cannot be counted as a launch.
xcrun simctl io "$phone" screenshot "$RUNNER_TEMP/iphone.png"
xcrun simctl spawn "$phone" launchctl list | grep -F 'UIKitApplication:io.github.citrus13.tailtown' | grep -E '^[0-9]+'
xcrun simctl terminate "$phone" io.github.citrus13.tailtown
xcrun simctl shutdown "$phone" >/dev/null 2>&1 &
