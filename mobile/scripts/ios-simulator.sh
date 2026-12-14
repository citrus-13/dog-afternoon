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
print(next(d["udid"] for k in sorted(rows,key=key,reverse=True) if ".iOS-" in k for d in rows[k] if d["name"].startswith("iPhone")))
')
echo "Booting iPhone simulator"
xcrun simctl boot "$phone"
xcrun simctl bootstatus "$phone" -b
echo "Installing simulator build"
xcrun simctl install "$phone" "$app"
xcrun simctl get_app_container "$phone" io.github.citrus13.tailtown app
xcrun simctl launch "$phone" io.github.citrus13.tailtown
sleep 25
xcrun simctl io "$phone" screenshot "$RUNNER_TEMP/iphone.png"
xcrun simctl terminate "$phone" io.github.citrus13.tailtown
xcrun simctl shutdown "$phone" >/dev/null 2>&1 &
