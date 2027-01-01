#!/bin/bash
# Plays the app in the simulator: menus, the way into the room, a fight, and whether the pets are still there afterwards.
# The simulator has no camera and no tracking; a drawn room stands in for both.
# usage: bash ios/tests/simulator.sh <RoomMonsters.app> <folder for pictures>
set -u
app="$1"; shots="$2"; id=app.roommonsters.placeholder; here="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$shots"
phone=$(xcrun simctl list devices available | grep -E "iPhone" | head -1 | grep -oE "[0-9A-F-]{36}")
xcrun simctl list devices available | grep "$phone"
xcrun simctl boot "$phone"; xcrun simctl bootstatus "$phone" -b > /dev/null
xcrun simctl install "$phone" "$app" || exit 1
( xcrun simctl spawn "$phone" log stream --style compact --predicate 'eventMessage CONTAINS "ROOM" OR eventMessage CONTAINS "WebContent"' > "$shots/log.txt" ) & log=$!
start() { SIMCTL_CHILD_ROOM_SCRIPT="$(cat "$here/$1.js")" xcrun simctl launch --terminate-running-process "$phone" $id > /dev/null; }
said() { for i in $(seq "$2"); do grep -q "$1" "$shots/log.txt" && return 0; sleep 1; done; echo "never said: $1"; return 1; }
bad=0
start fight
sleep 6; xcrun simctl io "$phone" screenshot "$shots/1_home.png" > /dev/null 2>&1
said "ROOM fighting" 120 || bad=1
for i in 1 2 3 4; do sleep 2; xcrun simctl io "$phone" screenshot "$shots/2_fight$i.png" > /dev/null 2>&1; done
said "ROOM success" 60 || bad=1
start again
for i in $(seq 60); do [ "$(grep -c "ROOM success" "$shots/log.txt")" -ge 2 ] && break; sleep 1; done; [ $i -lt 60 ] || { echo "the second start said nothing"; bad=1; }; sleep 3
xcrun simctl io "$phone" screenshot "$shots/3_again.png" > /dev/null 2>&1
start hunt
said "ROOM hunting" 90 || bad=1
for i in 1 2; do sleep 3; xcrun simctl io "$phone" screenshot "$shots/4_hunt$i.png" > /dev/null 2>&1; done
said 'hunt[^a-z]*:true' 30 || bad=1
xcrun simctl terminate "$phone" $id
kill $log
xcrun simctl spawn "$phone" launchctl list > /dev/null
find ~/Library/Logs/DiagnosticReports -name "RoomMonsters*" -exec cp {} "$shots/" \; 2>/dev/null
grep "ROOM" "$shots/log.txt" | cut -c1-600
ls "$shots"
grep -q "ROOM.*failure" "$shots/log.txt" && bad=1
exit $bad
