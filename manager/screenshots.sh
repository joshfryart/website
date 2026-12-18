#!/usr/bin/env bash
# Runs inside the CI emulator: installs the APK, opens each screen in demo mode, saves PNGs to shots/.
set -e
mkdir -p shots
adb install -r ShopManager.apk
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
for s in home pieces piece new orders order more shipping discounts settings; do
  arg=""; [ "$s" != home ] && arg="--es screen $s"
  adb shell am start -S -W -n art.joshfry.manager/.MainActivity --ez demo true $arg
  sleep 7
  adb exec-out screencap -p > "shots/$s.png"
done
ls -la shots
