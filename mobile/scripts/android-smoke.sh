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
device shell cmd connectivity airplane-mode enable
device shell svc wifi disable
device shell svc data disable
device shell settings get global airplane_mode_on | grep -q 1
device install -t tailtown/TailTown-1.1.0-debug.apk
app=io.github.citrus13.tailtown
device shell am start -W -n "$app/.MainActivity"
sleep 9
device shell pidof "$app"
device exec-out screencap -p > screens/android-home.png
# Target the accessible WebView button, falling back to the known Pixel 6 layout.
device shell uiautomator dump /sdcard/window.xml || true
device exec-out cat /sdcard/window.xml > tree.xml || true
pos=$(python3 - <<'PY'
import re
from pathlib import Path
for item in Path('tree.xml').read_text().split('<node '):
    if '灯塔来信' not in item:continue
    match=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',item)
    if match:
        x,y,a,b=map(int,match.groups())
        if a-x < 360:print((x+a)//2,(y+b)//2);break
else: print(970,345)
PY
)
read -r x y <<<"$pos"
device shell input tap "$x" "$y"
sleep 2
device exec-out screencap -p > screens/android-letter.png
device shell pidof "$app"
# Finish the first activity on a clean Pixel 6, then verify the persisted branch choice.
device shell input tap 540 1620
sleep 2
device exec-out screencap -p > screens/android-bay.png
device shell input tap 380 2210
sleep 9
device exec-out screencap -p > screens/android-bottle.png
device shell am force-stop "$app"
device shell am start -W -n "$app/.MainActivity"
sleep 6
device shell input tap "$x" "$y"
sleep 2
device exec-out screencap -p > screens/android-reopened.png
device shell pidof "$app"
device logcat -d -s Capacitor/Console:E AndroidRuntime:E | tail -15
if device logcat -d -s Capacitor/Console:E | grep -F 'Error injecting safe area CSS'; then exit 1;fi
