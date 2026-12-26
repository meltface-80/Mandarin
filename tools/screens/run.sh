#!/usr/bin/env bash
# Inside the booted emulator (screenshots.yml): Mandarin on the made-up library, a tidy status bar, the app installed,
# then shoot.py through its screens into tools/screens/out. $1 is the runner's temporary folder (the app and the logs).
set -euo pipefail
tmp="$1"
mkdir -p tools/screens/out
# The phone's log kept whatever happens, while the emulator is still up.
trap 'timeout 30 adb logcat -d -t 3000 > tools/screens/out/logcat.txt || true' EXIT
nohup node tools/screens/serve.js "$tmp/library" > "$tmp/server.log" 2>&1 &
for _ in $(seq 1 120); do grep -q "screens: Mandarin on" "$tmp/server.log" && break; sleep 5; done
grep "screens:" "$tmp/server.log"
# 12:00, full battery and signal, no notifications.
adb shell settings put global sysui_demo_allowed 1
adb shell am broadcast -a com.android.systemui.demo -e command enter
adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 1200
adb shell am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false
adb shell am broadcast -a com.android.systemui.demo -e command network -e wifi show -e level 4
adb shell am broadcast -a com.android.systemui.demo -e command notifications -e visible false
adb install -g "$tmp/app.apk"
python3 tools/screens/shoot.py tools/screens/out
