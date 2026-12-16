#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/android-avd.sh"
# Disable the radios first. Android 35 otherwise shows a Wi-Fi heads-up
# notification exactly over the letter button on first boot.
# Boot-completed can precede the telephony service. Require airplane mode
# and Wi-Fi off even on an AVD that has no cellular radio.
# First-boot provisioning can turn Wi-Fi back on after the first successful
# check. Require a continuous eight-second offline window before installation.
echo 'Waiting for stable offline state'
stable=0
for n in {1..40}; do
  if [[ "$stable" == 0 ]];then
    device shell svc wifi disable && device shell cmd connectivity airplane-mode enable || { sleep 2;continue; }
  fi
  wifi=$(device shell settings get global wifi_on | tr -d '\r')
  airplane=$(device shell settings get global airplane_mode_on | tr -d '\r')
  routes=$(device shell ip route show)
  echo "Radio check $n: Wi-Fi $wifi, airplane $airplane, prior stable samples $stable"
  if [[ "$wifi" == 0 && "$airplane" == 1 ]] && ! grep -q '^default ' <<<"$routes";then
    stable=$((stable+1))
    if ((stable>=5));then break;fi
  else
    stable=0
  fi
  sleep 2
done
if ((stable<5));then echo 'Could not confirm an offline emulator';exit 1;fi
device shell cmd statusbar collapse
echo 'Installing the offline build'
current=tailtown/TailTown-1.10.0-smoke.apk
previous=tailtown/TailTown-1.9.0.apk
if [[ -f "$previous" ]];then device install "$previous";else device install -t "$current";fi
app=io.github.citrus13.tailtown
device shell am start -W -n "$app/.MainActivity"
# On a busy hosted emulator the WebView can take longer than the splash.
# Require a rendered game frame before tapping. All thresholds and the
# fallback positions are specific to this workflow's fixed 1080 x 2400 AVD.
picture(){
  device shell pidof "$app" >/dev/null
  device exec-out screencap -p > "screens/android-$1.png"
}
wait_for_game(){
  for n in {1..25}; do
    sleep 2
    picture "$1"
    if [[ $(wc -c < "screens/android-$1.png") -gt 140000 ]]; then
      sleep 2
      picture "$1"
      return 0
    fi
  done
  echo "Timed out before the first game frame" >&2
  return 1
}
tap(){
  device shell input tap "$1" "$2"
  sleep 3
  picture "$3"
}
wait_for_game home
device shell cmd statusbar collapse
sleep 3
# An Android 35 first-boot Launcher ANR can steal focus after the WebView
# has drawn. Only handle the launcher's own dialog on this disposable AVD.
# Any game ANR or an unknown foreground window must fail the check.
for attempt in {1..5}; do
  focus=$(device shell dumpsys window | grep -m1 'mCurrentFocus=' || true)
  echo "$focus"
  if [[ "$focus" == *"com.google.android.apps.nexuslauncher"* &&
        ( "$focus" == *"ANR"* || "$focus" == *"Application Not Responding:"* ) ]]; then
    picture "launcher-$attempt"
    device shell am force-stop com.google.android.apps.nexuslauncher
  elif [[ "$focus" == *"$app/"*".MainActivity"* ]]; then
    break
  fi
  sleep 2
done
[[ "$focus" == *"$app/"*".MainActivity"* ]] || { picture window; exit 1; }
picture ready
tap 970 360 letter
tap 540 1620 bay
# The coast has a sparse background. A full-size town shot here usually
# indicates a missed button. Retain the frame even on failed runs.
[[ $(wc -c < screens/android-bay.png) -lt 180000 ]] || { echo "Check coast transition";exit 1; }
device shell input tap 380 2210
sleep 9
picture bottle
device shell am force-stop "$app"
if [[ -f "$previous" ]];then
  device install -r "$current"
  device shell dumpsys package "$app" > updated.txt
  grep -F 'versionName=1.10.0' updated.txt
fi
device shell am start -W -n "$app/.MainActivity"
wait_for_game restored
tap 970 360 reopened
# The phone-width diary is accessible without signing in.
device shell am force-stop "$app"
device shell am start -W -n "$app/.MainActivity"
wait_for_game before-diary
tap 940 2200 diary
# Exercise the new room controls after restoring the story.
device shell am force-stop "$app"
device shell am start -W -n "$app/.MainActivity"
wait_for_game return
tap 975 224 room
tap 180 2200 stroke
tap 108 386 heart
# Verify the released app's own login choices, without entering credentials
# or sending real player traffic through a hosted device.
if [[ -f "$previous" ]];then
  device shell am force-stop "$app"
  device shell am start -W -n "$app/.MainActivity"
  wait_for_game before-account
  tap 106 576 account
  # Some WebView versions expose only the parent to UI Automator. Always
  # check the visible labels too, and reject Apple in both the build and UI.
  if device shell uiautomator dump /sdcard/tailtown-login.xml &&
      device exec-out cat /sdcard/tailtown-login.xml > login.xml; then
    if grep -Fq '使用 Apple 登录' login.xml; then exit 1;fi
    if grep -Fq '使用 Google 登录' login.xml && grep -Fq '邮箱登录' login.xml;then
      echo 'Android accessibility tree also exposed both providers'
    fi
  fi
  unzip -p "$current" assets/public/town.html > release.html
  grep -Fq '"android":{"google":true,"apple":false}' release.html
  if ! python3 -c 'from PIL import Image, ImageChops' >/dev/null 2>&1; then
    python3 -m pip install --only-binary=:all: --target "$RUNNER_TEMP/screen-tools" Pillow==12.1.1
    export PYTHONPATH="$RUNNER_TEMP/screen-tools"
  fi
  python3 "$GITHUB_WORKSPACE/mobile/tests/check-login-screen.py" screens/android-account.png
  echo 'Verified Google and email buttons in the distribution APK. No identity selected.'
fi
device shell pidof "$app"
device logcat -d -s Capacitor/Console:E AndroidRuntime:E | tail -15
if device logcat -d -s Capacitor/Console:E | grep -F 'Error injecting safe area CSS'; then exit 1;fi
