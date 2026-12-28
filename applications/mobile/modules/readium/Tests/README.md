# Reproducing "app switch sends me back to the start of the chapter"

```
I'll be reading a chapter get about half way through and switch apps or tab to
something else and when I come back it brings me to the beginning of the chapter.
```

This package compiles the real `../ios/EPUBView.swift` outside Expo and outside
Xcode, with stand-ins for Readium and Expo, and reproduces the failure in a
deterministic Swift Testing suite.

```shell
swift test --package-path applications/mobile/modules/readium/Tests
```

The suite is currently **red**: four failures -- three steps of the reported
symptom, plus the neighbouring jump that the same navigation trigger produces
without any unmeasured progression. The sections below cover what the tests assert, where a wrong
progression comes from, what was measured on a simulator, and what this harness
does and does not prove.

## Contents

```
Package.swift                              swift-tools-version 6.1, macOS 15
Sources/Readium/EPUBView.swift             symlink -> ../../ios/EPUBView.swift
Sources/Readium/Stubs.swift                AppContext / BookService / player / audiobook
Sources/UIKit/                             UIView, UIViewController, UIWindow, UIScreen
Sources/ExpoModulesCore/                   ExpoView, EventDispatcher, props wrappers
Sources/ReadiumShared/                     URL, MediaType, Locator, Publication, ...
Sources/ReadiumNavigator/                  EPUBNavigatorViewController, VirtualWebPage, ...
Sources/ReadiumNavigator/WebScriptEngine   the storyteller.* scripts, on JavaScriptCore
Sources/ReadiumAdapterGCDWebServer/        HTTPServer
Tests/EPUBViewTests/EPUBViewHarness.swift  mount the view the way the pod does
Tests/EPUBViewTests/StaleLocationReportTests.swift
SimulatorVerification/                     the real-navigator probe, see its README
```

The symlink is deliberate: it is the only way to compile the shipped file
unaltered instead of a copy that silently drifts. Do not "fix" it into a copy.

## Mounting is the tricky part

`layoutSubviews()` only creates the navigator when `superview != nil`, and it
needs a `UIWindow` ancestor for `screen.windowScene`. The pod runs inside an
`ExpoView`, so there is no real view hierarchy here. `EPUBViewHarness` fakes it:
`UIView.addSubview(_:)` sets the child's `superview`, and
`UIWindow(rootViewController:)` makes itself the window of whatever view is
created. `UITabBarController` is a real `UIViewController` subclassed as an
`ExpoView`, because `EPUBView` walks the responder chain for it.

`finalizeProps()` is the Expo `OnViewDidUpdateProps` hook. Nothing calls it in
these tests except `mount()` and `pushLocator(_:)`, which is what makes prop
round-trips explicit.

## What the tests assert

`Tests/EPUBViewTests/StaleLocationReportTests.swift`.

| Test                                                                     | Status  | Asserts                                                                                                                                                                                     |
| ------------------------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `userPageTurnReachesJavaScript`                                          | green   | a progression the reader caused still reaches JavaScript. Any fix that swallows the wrong report has to keep this passing.                                                                  |
| `spreadThatHasNotReportedYetIsReportedAsTheChapterStart`                 | green   | Readium's side: a spread the web view has not reported on reads as progression 0, and the correction arrives as a second, separate `locationDidChange`.                                     |
| `navigatorLocationCarriesNoClipIdSoFragmentEqualityCannotGateNavigation` | green   | why the fix cannot be "compare with `isSameLocatorPosition` instead": `navigator.currentLocation` carries no clip id, so the fragment rule answers "different" for every readaloud locator. |
| `reloadDeferredUntilForegroundDoesNotReportTheChapterStart`              | green   | Readium defers a reload requested while the app is inactive, and nothing is reported while backgrounded.                                                                                    |
| `spreadReloadDoesNotReportTheChapterStart`                               | **red** | a progression-0 report that arrives mid-restore is forwarded to JavaScript as if the reader had moved there.                                                                                |
| `spreadReloadOfAPlainEbookDoesNotReportTheChapterStart`                  | **red** | same for a book with no media overlays, where `EPUBView`'s own "is the saved fragment still on screen?" probe has nothing to look for.                                                      |
| `staleChapterStartDoesNotMakeTheReaderJumpToTheBeginningOfTheChapter`    | **red** | the reported symptom: the round-tripped locator makes `EPUBView` call `go(to: "@0")` — the reader is dropped at the top of the chapter.                                                     |
| `locatorLaggingBehindTheReaderDoesNotJumpTheReaderBackwards`             | **red** | the same navigation trigger firing on a _confirmed_ locator that merely lagged behind the reader. Not fixable by only suppressing unmeasured reports — see "Where a fix has to live".       |

## Where a wrong progression comes from

Two properties of the reporting pipeline do all the work. Nothing here is a bug
in the strict sense — each step is deliberate in isolation.

**1. A spread with no measurement reads as the start of the chapter.**

`EPUBReflowableSpreadView` keeps the last progression the web view reported, and
that cache starts out `nil`:

```swift
// EPUBReflowableSpreadView.swift:136-144
func progression(in view: ...) -> ClosedRange<Double> {
    guard let progression = spreadView.progression else {
        return default                       // `default: 0 ... 0`
    }
    return progression
}
```

**2. The measurement is async, coalesced, and re-read when it is delivered.**

The web view posts progressions from a `ResizeObserver` handler
(`readium-reflowable.js`, function `w()`):

```js
h = r() // measure NOW
if (b) return // b: one report in flight
b = true
requestAnimationFrame(() => {
  // deliver on a LATER frame
  b = false
  webview.messageHandlers["progressionChanged"].postMessage({
    first: h.first,
    last: h.last,
  })
})
```

`w()` is also wired to `resize` and runs `cancelAnimationFrame` first, so every
layout change re-queues the delivery. And `h` is re-read when the frame fires,
so what arrives is "the last measurement", not "the measurement at request
time".

Native side, `EPUBReflowableSpreadView.swift`:

```swift
private var progression: ClosedRange<Double>?                      // :320
private var previousProgression: ClosedRange<Double>?              // :322

func progressionDidChange(_ progression: ClosedRange<Double>) {    // :325
    self.progression = progression                                 // cache
    setNeedsNotifyPagesDidChange()                                 // :346: cancel + 0.3s timer
}

func notifyPagesDidChange() {                                      // :352
    guard previousProgression != progression else { return }       // only if the cache moved
    previousProgression = nil
    delegate?.spreadViewPagesDidChange(self, ...)                  // -> updateCurrentLocation()
}
```

`go(to:)` for a paged spread does not close the gap: it sets the cache to a
progression _range_ taken from the locator, not from the document (`:216-221`),
and `EPUBReflowableSpreadView.go(to locator:)` (:186-214) picks
`scroll(toTagID:)` whenever the locator has any fragment — which it does for
every readaloud book, since `EPUBView.emitCurrentLocator` merges a media-overlay
clip id into the locator it reports.

Then `EPUBNavigatorViewController.updateCurrentLocation`
(`EPUBNavigatorViewController.swift:747-767`):

```swift
execute(when: { [weak self] in self?.state == .idle }, pollingInterval: 0.1) {
    let (location, _) = self.computeCurrentLocationAndViewport()
    self.currentLocation = location
    guard let delegate, let location,
          location != self.notifiedCurrentLocation          // dedup: only an IDENTICAL locator
    else { return }
    self.notifiedCurrentLocation = location
    delegate.navigator(self, locationDidChange: location)
}
```

`computeCurrentLocationAndViewport` (:660-733) computes the locator _at that
moment_, from `state.pendingLocator` if there is one, otherwise from the
spread's cached progression, otherwise `0 ... 0`.

So the app can be handed:

- a progression the web view never measured — `0 ... 0` from a spread with no
  report, or `state.pendingLocator`, the position someone _requested_;
- and later, separately, the corrected measurement. The first report is not
  cancelled or retracted; it is a normal `locationDidChange`.

Nothing in the reported locator marks it as provisional. `EPUBView` cannot tell
"the reader is at the start" from "the navigator has not heard from the web view
yet".

One more timing detail that matters for the restore: `reloadSpreads(force:)`
runs `_reloadSpreads` (:590-628), which does `on(.load(locator))` and ends with
a synchronous `on(.loaded)` — the state machine goes `.loading` → `.idle` in one
call, while the document load is still in flight. `go(to:)` only needs `.idle`,
so `EPUBView`'s `go(to: saved)` during a restore is accepted rather than
refused.

## Why the app turns it into a jump to the chapter start

`EPUBView` reports the progression it was handed, with two gates, and both can
be open exactly when it matters:

- `emitCurrentLocator` asks `propLocatorVisibility` — via the injected
  `storyteller.getFragmentPageProportion` / `readium.findFirstVisibleLocator` —
  whether the locator the app was told about is still on screen. For a spread
  that has not laid out yet the probe answers _unknown_, and the
  `guard let propLocatorVisibility, propLocatorVisibility` treats unknown as
  "not on screen". For a book with no media overlays there is no fragment to
  look for, so it answers nil, same result.
- `initialLocatorEmissionInProgress` / `storytellerInitialLocatorReady` only
  gates the first emission; it does not care whether the progression was
  measured.

Then React does what it is told, and the loop closes:

```
native emits progression 0
  -> Epub.tsx onLocatorChange -> bookLocatorChanged (components/Epub.tsx:299-311)
  -> updatePosition: SQLite write + optimistic getBook patch (store/localApi.ts:463-490)
  -> new `locator` prop
  -> EPUBView.finalizeProps()
  -> PagedEPUBLayoutBehavior.shouldNavigateToLocator (ios/EPUBView.swift:120-125)
     `locator != view.navigator?.currentLocation`
     -- true, because Readium has by now corrected itself to 0.42
  -> navigator.go(to: "@0")   the reader is at the top of the chapter
```

Only the paged layout has this hole, and it is structural rather than a wrong
comparison:

- **paged** navigates on _any_ difference from `navigator.currentLocation`, on every
  `finalizeProps()`, whether or not playback is running;
- **scroll** navigates only when the href changed, the layout mode changed, or there
  is no current location yet (`ScrollEPUBLayoutBehavior.shouldNavigateToLocator`,
  :193-200). A same-href change goes through `handleExternalLocatorChange`
  (:208-221), gated on `change.locatorChangedFromExternalUpdate` and `!isPlaying` —
  and that flag is computed with `isSameLocatorPosition` against the previous prop
  locator and against `lastEmittedLocator` (:432-434), so a locator `EPUBView`
  emitted itself never re-enters as a navigation request.

`isSameLocatorPosition` (:321-342) cannot simply be moved into the paged comparison
-- its rule is "if either side has a fragment, the fragment decides", and
`computeCurrentLocationAndViewport` never puts a media-overlay clip id in
`navigator.currentLocation` (:700-731). Compare a clip-tagged prop locator with it
and it answers "different" every time, exactly like `!=` does today.

For the reader it does not matter whether the web view ever _displayed_ the top
of the chapter. Their saved position is gone, so the next reload or tab switch
lands them there anyway.

## Fidelity: what was measured, not guessed

The stand-ins are models, so each modelled behaviour was checked against the
real navigator running in a simulator (`xcodebuild` + `xcrun simctl`, iPhone 17
Pro) with the real `EPUBNavigatorViewController` and a real `WKWebView`:

| Observation                                                                                                                                                 | How                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| A valid saved fragment anchor _does_ resolve and restore — `scrollToId` returned `true`, `scrollLeft = 147936`, web view at 0.798                           | wrapped `readium.scrollToId` with a user script dumping element, rect, `client rects`, `document.scrollWidth` and `font-status` |
| A long chapter with a 450 KB web font and the anchor resolved still emitted `progression=0` **once in 12 restores**, then `progression=0.7965` 306 ms later | 3000-paragraph fixture, `PROBE_FINALIZE=none`                                                                                   |
| Restores normally produce a _single_ event, the correct one                                                                                                 | 20 of 21 runs                                                                                                                   |
| With `go(to:)` during the load (what `finalizeProps` does) the first event carries the _requested_ progression, 0.42 — 10 of 10                             | matches the `state.pendingLocator` branch at :666-670                                                                           |
| `submitPreferences` mid-session reloads the spreads, and reports `progression=0.42` for the new spread                                                      | `reloadSpreads(force:)` on preference change                                                                                    |
| Killed WebContent process restores correctly (progression preserved at 0.7965, 2/2) — a reload does not lose the position                                   | `xcrun simctl spawn <udid> kill -9 <WebContent pid>`                                                                            |

Two conclusions from that, both reflected in the harness:

- The spontaneous reproduction is **rare** (1 in 21 with a long chapter and a
  web font). The report's frequency in the real app is not measured. This
  harness is deterministic: it forces the ordering the race produces, it does
  not claim the race is common.
- The wrong value is not "a bogus anchor 404". A bogus or absent anchor was also
  tested and does produce exactly this (one event, `progression=0`), but it is
  not needed to explain the report — an unmeasured or provisional progression is
  enough.

## What this harness proves, and what it does not

It proves, with real shipped code:

- `EPUBView` reports a progression that Readium never measured, and cannot tell
  it apart from a real one;
- it then _navigates_ to that progression if it round-trips back through React —
  the reported symptom, end to end;
- the guards that exist (`propLocatorVisibility`,
  `storytellerInitialLocatorReady`) are visibility- and lifecycle-based, so they
  do not cover the "value was never measured" case, and in the readaloud case
  the suppression that does happen is incidental: it depends on the savedlro
  fragment being on screen at the moment the stale report arrives.

It does **not** prove a frequency, and it does not model the real timing race —
`VirtualWebPage` is a synchronous JS-VM simulation, not a web view. The racy
ordering is _forced_, from the shape the probe measured.

## Modelling decisions in the stand-in

`Sources/ReadiumNavigator/VirtualWebPage.swift` models the web page: document
load, the `spreadLoaded` message, `readium.scrollToId` / `scrollToPosition`,
fragment visibility, and the reporter.

- Timers are real: the 0.2s pending-location delay
  (`EPUBReflowableSpreadView.swift:154-161`), the 0.3s
  `setNeedsNotifyPagesDidChange` debounce (:346-350), the 0.1s
  `updateCurrentLocation` polling (`EPUBNavigatorViewController.swift:747-756`),
  and the state machine's event table (:188-226) including `.load`/`.loaded`
  arriving in the same call.
- Single-flight reporting and "re-read the measurement when it is delivered" are
  both modelled, because both are what make the stale value possible.
- `holdReports` / `resumeReports()` stand in for an animation frame that never
  comes back. They exist because sub-frame `Task.sleep` is not a dependable
  clock on the main actor — the harness, the view and this model all share it —
  so the late-report ordering has to be expressed by holding and releasing
  rather than by delaying. The red tests use the more robust of the two
  orderings, `currentViewReadyDelay = 0`: a fresh spread view handed over before
  the web view has reported anything.
- `currentViewReadyDelay` models when the collection view hands over its current
  spread view; `computeCurrentLocationAndViewport` gives up without one
  (:672-674) and so does `evaluateJavaScript` (:949-951), which is why
  `EPUBView`'s visibility probe can answer "unknown".
- The `storyteller.*` user script is evaluated for real with `JavaScriptCore`
  (`Sources/ReadiumNavigator/WebScriptEngine.swift`), so the JavaScript half of
  `propLocatorVisibility` is exercised, not stubbed.
- `reloadSpreads` while inactive is deferred, mirroring :579-582 ("If we reload
  the spreads while the app is in the background, the web view will reset to
  progression 0 instead of the current one").

## Where a fix has to live

The report a fix can rely on is the one that says "the web view measured this",
which Readium's delegate API does not distinguish today. Options:

1. in `EPUBView`: (a) don't emit a progression that has not been confirmed by a
   web view measurement; (b) don't `go(to:)` a same-href progression that is
   behind where the reader measurably is;
2. in `Epub.tsx` / the store: don't persist a progression-0 same-href locator
   that arrives straight after a restore, and don't send a just-emitted locator
   back as a prop to navigate to;
3. upstream: report _why_ a location is being reported — unmeasured,
   provisional, measured — or don't report `0 ... 0` for a spread that has never
   reported, so the app can tell.

### Is 1(a) alone enough?

For the reported bug, yes: the chapter start the reader loses their position to
originates in a locator `EPUBView` emitted itself, so never emitting an
unmeasured progression removes it before it can be persisted and fed back. It is
also the only option that fixes the _data_, not just the visible jump, and it is
the safe one — nothing in the app depends on receiving a progression nobody
measured.

1(b) is not redundant, because the navigation trigger does not require a bad
emission. `PagedEPUBLayoutBehavior.shouldNavigateToLocator` is

```swift
!change.enteredPageLayout && locator != view.navigator?.currentLocation   // EPUBView.swift:120-125
```

and it is checked on _every_ `finalizeProps()`, with no `isPlaying` gate and no
check that the prop locator came from `EPUBView`. It is effectively "any prop
update", because the two sides are never equal for a readaloud book:
`computeCurrentLocationAndViewport` builds its locator from
`publication.locate(link)` and only sets `progression`
(`EPUBNavigatorViewController.swift:700-731`), while `emitCurrentLocator` merges
a media-overlay clip id into everything it reports. So _any_ prop locator behind
the reader is a real navigation, and there are ordinary sources of that:

- `Epub.tsx` returns early from `onLocatorChange` while `isPlaying`
  (components/Epub.tsx:299-302), so during readaloud the prop only advances from
  `playerClipChanged` (store/listeners/syncListeners.ts:253-279) — tap ahead
  while listening and the prop is behind;
- a page turn landing between an emission and the `updatePosition` cache patch
  (store/localApi.ts:463-490) puts an older confirmed locator in the prop;
- sync and `returnToPreviousPosition` write locators that did not come from
  `EPUBView` at all (store/listeners/syncListeners.ts:47-84).

`locatorLaggingBehindTheReaderDoesNotJumpTheReaderBackwards` is red today and
1(a) cannot turn it green.

### Would `isSameLocatorPosition` be the right comparison there?

No -- swapping it into `shouldNavigateToLocator` changes nothing:

```swift
let lhsFragment = lhs.locations.fragments.first
let rhsFragment = rhs.locations.fragments.first
if lhsFragment != nil || rhsFragment != nil {
    return lhsFragment == rhsFragment          // EPUBView.swift:330-335
}
```

Compared against `navigator.currentLocation`, the prop locator's clip id faces an
empty fragment list, so the helper answers false and `go(to:)` runs -- exactly what
`!=` does today. With no fragment on either side it falls through to
`abs(a - b) < 0.00001`, which is equality again. The green
`navigatorLocationCarriesNoClipIdSoFragmentEqualityCannotGateNavigation` pins this
down. The helper is right where it is used: comparing app-level locators with each
other (prop vs previous prop, prop vs `lastEmittedLocator`), where both sides carry
the clip id and "same clip?" is the question being asked.

What the paged layout is missing is the scroll layout's _structure_: separate "did
the app ask for a new position" from "is the navigator already there". Gating
same-href navigation on `change.locatorChangedFromExternalUpdate` -- already
computed (:432-434), already fragment-aware, already false for locators `EPUBView`
emitted itself -- reproduces the scroll layout's protection with no new state, and
turns `staleChapterStartDoesNotMakeTheReaderJumpToTheBeginningOfTheChapter` green.
It leaves `locatorLaggingBehindTheReaderDoesNotJumpTheReaderBackwards` red,
correctly: a foreign locator behind the reader is a genuinely external update, and
only a measured-position guard tells that apart from one the reader asked for. One
thing to verify first: readaloud clip following currently rides on this `go()` as
well as on `handlePlayingFragmentChanged` (:138-150) -> `schedulePagedClipChanged`
(:926), and the latter only fires when the clip id changed while `isPlaying`.

But 1(b) is the _risky_ half, and it has to be narrow: a same-href backwards
prop locator is sometimes exactly what the user asked for — "return to previous
position" is a toolbar control (components/toolbarItems/navigation/NavigationReturnControl.tsx:31-36), and readaloud follows the audio by being navigated to clip locators. A blanket "ignore backwards same-href props" breaks both. The defensible shape is a _window_, not a rule: while a restore is in flight, and for a short time after `EPUBView` emitted a locator itself, ignore a prop locator on the same href that is behind the last _measured_ progression. Conveniently, 1(a) already requires tracking "last progression the web view measured", which is the same state 1(b) needs — so if 1(a) is implemented, 1(b) is a few lines on top of it, and the two red jump tests pin both halves down.

Whichever it is, `userPageTurnReachesJavaScript` has to stay green: the reader's
own page turns still have to reach JavaScript.
