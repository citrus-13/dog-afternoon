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
