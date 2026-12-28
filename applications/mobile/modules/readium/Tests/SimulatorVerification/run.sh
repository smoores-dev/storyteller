#!/bin/bash
# Runs the Readium location probe -- the real EPUBNavigatorViewController with a
# real WKWebView in a simulator -- to check the fidelity claims in ../README.md.
#
# Everything is built in a scratch directory ($WORK, default /tmp/rmprobe) so the
# repo stays clean; this script copies the checked-in files there itself.
#
#   ./run.sh init                       # fixtures + xcodegen + pod install + build (slow, once)
#   ./run.sh progression                # saved locator with a progression only
#   ./run.sh fragment-real              # + a fragment that exists in the chapter
#   ./run.sh fragment-bogus             # + a fragment that does not
#   ./run.sh fragment-only              # fragment, no progression
#   ./run.sh kill                       # kill the WebContent process mid-session
#   ./run.sh repeat 12                  # count stale chapter-start reports
#
# Options (after the subcommand): --fixture FixtureLongFont --fragment p2400
# Environment: WORK (scratch dir), UDID (simulator), FIXTURE, FRAGMENT.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORK=${WORK:-/tmp/rmprobe}
UDID=${UDID:-}
BUNDLE=dev.local.Probe
APP="$WORK/dd/Build/Products/Debug-iphonesimulator/Probe.app"
FIXTURE=${FIXTURE:-FixtureLongFont}
FRAGMENT=${FRAGMENT:-p2400}
BOOKERLY=/Users/smoores/code/storyteller/applications/mobile/assets/fonts/Bookerly.ttf

MODE=${1:?subcommand required: init|progression|fragment-real|fragment-bogus|fragment-only|kill|repeat}
shift || true
while [[ $# -gt 0 ]]; do
  case "$1" in
    --fixture) FIXTURE="$2"; shift 2 ;;
    --fragment) FRAGMENT="$2"; shift 2 ;;
    *) shift ;;
  esac
done

sync_sources() {
  mkdir -p "$WORK/Sources/Probe"
  cp "$HERE/Podfile" "$HERE/project.yml" "$WORK/"
  cp "$HERE/main.swift" "$WORK/Sources/Probe/main.swift"
  cp "$HERE/make_fixture.py" "$WORK/"
}

case "$MODE" in
  init)
    sync_sources
    cd "$WORK"
    [ -d Fixture ] || python3 make_fixture.py "$WORK/Fixture" 3 40
    [ -d FixtureLong ] || python3 make_fixture.py "$WORK/FixtureLong" 5 3000
    [ -d FixtureLongFont ] || python3 make_fixture.py "$WORK/FixtureLongFont" 5 3000 "$BOOKERLY"
    xcodegen generate
    [ -d Pods ] || pod install --repo-update
    xcodebuild -workspace Probe.xcworkspace -scheme Probe -sdk iphonesimulator \
      -destination "generic/platform=iOS Simulator" -configuration Debug \
      -derivedDataPath "$WORK/dd" build
    exit $?
    ;;
esac

if [[ -z "$UDID" ]]; then
  # Prefer a booted iPhone, otherwise the first available one.
  UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
found = []
for runtime, devices in json.load(sys.stdin)["devices"].items():
    if "iOS" not in runtime:
        continue
    for d in devices:
        if d.get("isAvailable") and "iPhone" in d["name"]:
            found.append((not d.get("booted"), d["udid"]))
found.sort()
if found:
    print(found[0][1])
')
fi
if [[ -z "$UDID" ]]; then
  echo "ORCH: no simulator found; set UDID=<udid> (xcrun simctl list devices)" >&2
  exit 1
fi
echo "ORCH: simulator $UDID, fixture $FIXTURE, fragment $FRAGMENT" >&2

launch() { # $1 = PROBE_LOCATOR value, $2 = output file
  : > "$2"
  xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1
  xcrun simctl terminate "$UDID" "$BUNDLE" 2>/dev/null
  xcrun simctl install "$UDID" "$APP" || { echo "ORCH: install failed"; return 1; }
  # `xcrun simctl launch` does not pass the caller's environment to the app; only
  # SIMCTL_CHILD_* is forwarded.
  export SIMCTL_CHILD_PROBE_LOCATOR="$1"
  export SIMCTL_CHILD_PROBE_FIXTURE="$FIXTURE"
  export SIMCTL_CHILD_PROBE_FRAGMENT="$FRAGMENT"
  xcrun simctl launch --console-pty "$UDID" "$BUNDLE" 2>&1 | sed -u 's/\r$//' > "$2" &
  CAP=$!
  for _ in $(seq 1 60); do
    grep -qE "^PROBE: RESULT|FATAL" "$2" && break
    sleep 1
  done
  sleep 1
  kill "$CAP" 2>/dev/null
  xcrun simctl terminate "$UDID" "$BUNDLE" 2>/dev/null
  grep -E "PROBE:" "$2"
}

case "$MODE" in
  progression | fragment-real | fragment-bogus | fragment-only)
    launch "$MODE" /tmp/probe-$MODE.txt
    ;;
  kill)
    OUT=${OUT:-/tmp/probe-kill.txt}
    : > "$OUT"
    xcrun simctl bootstatus "$UDID" -b > /dev/null 2>&1
    xcrun simctl terminate "$UDID" "$BUNDLE" 2>/dev/null
    xcrun simctl install "$UDID" "$APP" || { echo "ORCH: install failed"; exit 1; }
    before=$(pgrep -f "com.apple.WebKit.WebContent" | tr '\n' ' ')
    export SIMCTL_CHILD_PROBE_LOCATOR=${SIMCTL_CHILD_PROBE_LOCATOR:-fragment-real}
    export SIMCTL_CHILD_PROBE_FIXTURE="$FIXTURE"
    export SIMCTL_CHILD_PROBE_FRAGMENT="$FRAGMENT"
    xcrun simctl launch --console-pty "$UDID" "$BUNDLE" 2>&1 | sed -u 's/\r$//' > "$OUT" &
    CAP=$!
    killed=0
    for _ in $(seq 1 120); do
      if [ "$killed" -eq 0 ] && grep -q "MARK:KILL-WEBCONTENT" "$OUT"; then
        for pid in $(pgrep -f "com.apple.WebKit.WebContent"); do
          case " $before " in *" $pid "*) continue ;; esac
          if lsof -p "$pid" 2>/dev/null | grep -q "$UDID"; then
            echo "ORCH: killing WebContent pid $pid (belongs to $UDID)" >> "$OUT"
            kill -9 "$pid" && killed=1
          fi
        done
        killed=$((killed > 0 ? 1 : 2))
      fi
      grep -q "^PROBE: RESULT" "$OUT" && break
      sleep 1
    done
    sleep 2
    kill "$CAP" 2>/dev/null
    xcrun simctl terminate "$UDID" "$BUNDLE" 2>/dev/null
    echo "ORCH: finished (webcontent killed=$killed)"
    grep -E "PROBE:" "$OUT"
    ;;
  repeat)
    N=${1:-10}
    hits=0
    for i in $(seq 1 "$N"); do
      out=$(launch fragment-real /tmp/probe-repeat.txt)
      line=$(printf '%s\n' "$out" | grep "^PROBE: RESULT")
      printf 'run %2d  %s\n' "$i" "$line"
      if printf '%s\n' "$out" | grep -q "locationDidChange progression=0.0 "; then
        hits=$((hits + 1))
      fi
    done
    echo "stale chapter-start reports in $N restores: $hits"
    ;;
  *)
    echo "unknown subcommand: $MODE" >&2
    exit 2
    ;;
esac
