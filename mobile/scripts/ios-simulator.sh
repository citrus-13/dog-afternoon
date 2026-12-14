#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Only use the disposable simulator on the GitHub-hosted CI machine.
[[ "${GITHUB_ACTIONS:-}" == "true" && "${TOWN_RUNNER:-}" == "github-hosted" ]]
xcodebuild -version
phone=$(xcrun simctl list devices available -j | python3 -c '
import sys, json, re
rows=json.load(sys.stdin)["devices"]
def key(k):return tuple(map(int,re.findall(r"\d+",k)))
print(next(d["udid"] for k in sorted(rows,key=key,reverse=True) if ".iOS-" in k for d in rows[k] if d["name"].startswith("iPhone")))
')
app="$RUNNER_TEMP/Derived/Build/Products/Debug-iphonesimulator/App.app"
xcrun simctl boot "$phone"
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
  -destination "id=$phone" -derivedDataPath "$RUNNER_TEMP/Derived" \
  CODE_SIGNING_ALLOWED=NO ONLY_ACTIVE_ARCH=YES build -quiet
test -f "$app/public/town.html"
cmp www/town.js "$app/public/town.js"
xcrun simctl bootstatus "$phone" -b
xcrun simctl install "$phone" "$app"
xcrun simctl launch "$phone" io.github.citrus13.tailtown
# Wait for the first full game frame after the splash screen.
sleep 12
xcrun simctl io "$phone" screenshot "$RUNNER_TEMP/iphone.png"
xcrun simctl terminate "$phone" io.github.citrus13.tailtown
xcrun simctl shutdown "$phone"
