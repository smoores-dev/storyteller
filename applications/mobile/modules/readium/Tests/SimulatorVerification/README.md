# Simulator verification

The SwiftPM package in `..` proves what `EPUBView` does with the locators it is
handed. It cannot say whether the real `EPUBNavigatorViewController` really
hands it those locators — Readium is a set of CocoaPods binaries there, not a
SwiftPM dependency.

This directory holds the standalone probe app that was used to check that
against the real navigator, in a simulator, with a real `WKWebView`:

| File              | What it is                                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main.swift`      | the probe — real `EPUBNavigatorViewController`, real `Publication` opening, a `locationDidChange` log, and the check `EPUBView.isPagedProgressionVisible(currentLocator:progression:)` runs |
| `make_fixture.py` | generates the test books (real EPUBs, with a web font in the long case)                                                                                                                     |
| `Podfile`         | Readium 3.6.0, the versions in `applications/mobile/ios/Podfile.lock`                                                                                                                       |
| `project.yml`     | Xcode project, via `xcodegen`                                                                                                                                                               |
| `run.sh`          | builds, installs, launches; forwards `PROBE_*` into the app; kills the WebContent process on request                                                                                        |

Manual check, not part of CI: it needs a simulator, `xcodegen`, `pod`, and
several minutes. Nothing is written into the repo — everything is built in
`$WORK` (default `/tmp/rmprobe`).

```shell
# once: generates the fixtures, generates the project, pod install, build
./run.sh init

# one locator shape
./run.sh progression                      # saved locator with a progression only
./run.sh fragment-real --fixture FixtureLongFont --fragment p2400
./run.sh fragment-bogus                   # fragment not in the chapter
./run.sh fragment-only                    # fragment, no progression

# web content process killed under memory pressure while suspended
./run.sh kill

# count stale chapter-start reports over N restores
./run.sh repeat 12
```

Locator shapes: `progression` is what a plain ebook stores; `fragment-real` what
a readaloud book stores (`EPUBView.emitCurrentLocator` merges a media-overlay
clip id into the locator it reports); `fragment-bogus` and `fragment-only` the
two degenerate cases, kept to show what an unresolvable anchor does — see below.

## What it showed

Run against `FixtureLongFont` (5 chapters × 3000 paragraphs, 450 KB web font),
restoring `p2400` — the anchor resolves and the position is restored, and the
stale report is what the bug is about:

```
PROBE: locationDidChange t=2638ms [S1 mount-and-restore] href=OEBPS/chapter_002.xhtml progression=0.4199134199134199
PROBE:       anchor p2400: x=69968 y=614 w=362 clientRects=1 docWidth=185724 bodyWidth=185724
PROBE:       web view: {"scrollLeft":77988,"scrollWidth":185724,"scrolledFraction":0.421}
PROBE:       EPUBView's guard was told "saved locator on screen? true"
PROBE: --- 1 locationDidChange events, 0 at the start of the chapter
PROBE: RESULT ... verdict=restored
```

`scrollToId` is instrumented by the probe (a user script records the element,
its rect, `scrollLeft` before/after, and the return value) because
`EPUBReflowableSpreadView.go(to locator:)` picks `scroll(toTagID:)` over
`scroll(toProgression:)` whenever the locator has any fragment, with no fallback
to progression if it fails — so with readaloud books an anchor failure alone
loses the position while still reporting "restored".

Measured, with the numbers the main README quotes:

| Case                                                                    | Result                                                                                                                                 |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| short chapter, `progression` only                                       | restored, 1 event, no chapter-start report                                                                                             |
| long chapter + web font, valid `p2400`                                  | `scrollToId` returned true, `scrollLeft` moved, restored — 20 of 21 restores                                                           |
| same, `PROBE_*` unset progression → `fragment-only` with a bogus anchor | **one event: `progression=0`** — an unresolvable anchor silently loses the position                                                    |
| same, `fragment-bogus` (bogus anchor _and_ progression)                 | **`progression=0`** — the bogus anchor wins, the progression is ignored                                                                |
| with `go(to:)` during the load (what `finalizeProps()` does)            | first event carries the _requested_ 0.42 — 10 of 10 — the `state.pendingLocator` branch at `EPUBNavigatorViewController.swift:666-670` |
| mid-session spread reload                                               | reports the progression, then a corrected one                                                                                          |
| `kill` (WebContent process killed, foreground)                          | restored — `reloadSpreads` re-reads `currentLocation` (:594), so a reload does not lose the position                                   |
| 12 restores, long chapter + web font, nothing forced                    | **1 spontaneous `progression=0`** after the scroll had already happened, corrected 306 ms later                                        |

The spontaneous rate is low — 1 in 12 here, 1 in 21 counting all restores. The
race window is Readium's 0.3s `notifyPagesDidChange` debounce against a web view
that has not delivered its next progression report; a chapter with more to lay
out is more likely to hit it, which is why the long chapter with a web font is
the fixture that reproduces.

The frequency in the real app was deliberately not measured: that would mean
instrumenting the app, and the report's own frequency is unknown. The harness in
`..` forces the ordering this probe observed rather than claiming the race is
common.

## Ruled out by this probe

- **"the stored media-overlay fragment does not exist"** — a bogus anchor does
  reproduce the symptom exactly, but Storyteller generates the XHTML ids and the
  SMIL `textref`s in the same pass (`libraries/align/src/align/align.ts`), a
  mid-session locator was read from the same EPUB seconds earlier, and the
  reported case involved no re-align, re-download or second device. Not the
  mechanism here — worth a separate defensive fix, not this bug.
- **"a spread reload publishes the chapter start because a fresh spread has no
  progression"** — modelled in the first version of the harness, and _not_ what
  the real navigator does on a foreground reload: it restores, because
  `reloadSpreads` re-reads `currentLocation` and `state.pendingLocator` covers
  the gap. `computeCurrentLocationAndViewport` returns `(nil, nil)` while there
  is no current view (:672-674), so there is no event at all in that window. The
  event comes from the _reporting_ pipeline, which is what the harness models
  now.
