#!/usr/bin/env bash
# Device SDK build only. A simulator binary cannot be installed on a phone.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "${GITHUB_ACTIONS:-}" == "true" && "${TOWN_RUNNER:-}" == "github-hosted" ]]
xcodebuild -version
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -sdk iphoneos \
  -destination 'generic/platform=iOS' -derivedDataPath "$RUNNER_TEMP/Phone" \
  CODE_SIGNING_ALLOWED=NO ONLY_ACTIVE_ARCH=NO build -quiet
app="$RUNNER_TEMP/Phone/Build/Products/Release-iphoneos/App.app"
info="$app/Info.plist"
test -x "$app/App"
xcrun lipo "$app/App" -archs
xcrun lipo "$app/App" -verify_arch arm64
[[ "$(plutil -extract DTPlatformName raw "$info")" == iphoneos ]]
[[ "$(plutil -extract CFBundleShortVersionString raw "$info")" == 1.10.0 ]]
[[ "$(plutil -extract CFBundleVersion raw "$info")" == 16 ]]
[[ "$(plutil -extract CFBundleIdentifier raw "$info")" == io.github.citrus13.tailtown ]]
for asset in www/*; do
  [[ ! -f "$asset" ]] || cmp "$asset" "$app/public/${asset#www/}"
done
mkdir -p "$RUNNER_TEMP/Payload"
ditto "$app" "$RUNNER_TEMP/Payload/App.app"
cd "$RUNNER_TEMP"
ditto -c -k --keepParent Payload TailTown-1.10.0-unsigned.ipa
unzip -tq TailTown-1.10.0-unsigned.ipa
shasum -a 256 TailTown-1.10.0-unsigned.ipa
echo "Device SDK and bundled game verified. Unsigned CI artifact only. Requires signing and provisioning."
