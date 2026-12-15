#!/usr/bin/env bash
# Run only against an ephemeral hosted Android virtual device.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${TOWN_RUNNER:-}" == github-hosted ]]
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export ANDROID_AVD_HOME="$RUNNER_TEMP/avd"
mkdir -p "$ANDROID_AVD_HOME" "$RUNNER_TEMP/screens"
cd "$RUNNER_TEMP"
image="system-images;android-35;google_apis;x86_64"
sdkmanager --install "$image" </dev/null >sdk.log 2>&1 || { tail -c 600 sdk.log; exit 1; }
echo no | avdmanager create avd --name TailTown --package "$image" --device pixel_6
# Limit KVM access to this job's own user on the disposable hosted VM.
start=("$ANDROID_HOME/emulator/emulator" -avd TailTown -port 5556 -no-window -no-audio -no-snapshot -no-boot-anim -no-metrics -gpu swiftshader -cores 2 -memory 3072)
device(){ adb -s emulator-5556 "$@"; }
if [[ ! -w /dev/kvm ]]; then
  if ! command -v setfacl >/dev/null; then sudo -n apt-get install -y --no-install-recommends acl; fi
  sudo -n setfacl -m "u:$(id -un):rw" /dev/kvm
  amended=true
fi
finish(){
  device emu kill >/dev/null 2>&1 || true
  if [[ "${amended:-}" == true ]]; then sudo -n setfacl -x "u:$(id -un)" /dev/kvm; fi
}
trap finish EXIT
adb start-server
"${start[@]}" >avd.log 2>&1 &
pid=$!
for n in {1..95}; do
  kill -0 "$pid" 2>/dev/null || { tail -40 avd.log; exit 1; }
  if [[ "$(device shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; then break; fi
  sleep 2
done
[[ "$(device shell getprop sys.boot_completed | tr -d '\r')" == 1 ]] || { tail -30 avd.log; exit 1; }
device shell input keyevent 82
# Disable the radios first. Android 35 otherwise shows a Wi-Fi heads-up
# notification exactly over the letter button on first boot.
device shell svc wifi disable
device shell svc data disable
for n in {1..20}; do
  [[ "$(device shell settings get global wifi_on | tr -d '\r')" == 0 ]] && break
  sleep 1
done
device shell cmd connectivity airplane-mode enable
device shell cmd statusbar collapse
sleep 8
device shell settings get global airplane_mode_on | grep -q 1
device install -t tailtown/TailTown-1.3.0-smoke.apk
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
  if [[ "$focus" == *"ANR"* && "$focus" == *"com.google.android.apps.nexuslauncher"* ]]; then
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
device shell pidof "$app"
device logcat -d -s Capacitor/Console:E AndroidRuntime:E | tail -15
if device logcat -d -s Capacitor/Console:E | grep -F 'Error injecting safe area CSS'; then exit 1;fi
