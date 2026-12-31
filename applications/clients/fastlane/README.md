fastlane documentation
----

# Installation

Make sure you have the latest version of the Xcode command line tools installed:

```sh
xcode-select --install
```

For _fastlane_ installation instructions, see
[Installing _fastlane_](https://docs.fastlane.tools/#installing-fastlane)

# Available Actions

## iOS

### ios ios_debug

```sh
[bundle exec] fastlane ios ios_debug
```

Build the iOS app in Debug configuration

### ios macos_debug

```sh
[bundle exec] fastlane ios macos_debug
```

Build the macOS app in Debug configuration

### ios tvos_debug

```sh
[bundle exec] fastlane ios tvos_debug
```

Build the tvOS app in Debug configuration

### ios watchos_debug

```sh
[bundle exec] fastlane ios watchos_debug
```

Build the watchOS app in Debug configuration

### ios debug_all

```sh
[bundle exec] fastlane ios debug_all
```

Build all Apple platforms in Debug configuration

### ios ios_beta

```sh
[bundle exec] fastlane ios ios_beta
```

Build and push a new release build of the iOS app to TestFlight

### ios macos_beta

```sh
[bundle exec] fastlane ios macos_beta
```

Build and push a new release build of the macOS app to TestFlight

### ios tvos_beta

```sh
[bundle exec] fastlane ios tvos_beta
```

Build and push a new release build of the tvOS app to TestFlight

### ios ios_external_beta

```sh
[bundle exec] fastlane ios ios_external_beta
```

Build the iOS app and distribute it to the external TestFlight group named by
TESTFLIGHT_EXTERNAL_GROUP

### ios macos_external_beta

```sh
[bundle exec] fastlane ios macos_external_beta
```

Build the macOS app and distribute it to the external TestFlight group named by
TESTFLIGHT_EXTERNAL_GROUP

### ios tvos_external_beta

```sh
[bundle exec] fastlane ios tvos_external_beta
```

Build the tvOS app and distribute it to the external TestFlight group named by
TESTFLIGHT_EXTERNAL_GROUP

### ios beta_all

```sh
[bundle exec] fastlane ios beta_all
```

Build and push new release builds of all Apple platforms to TestFlight

### ios ios_release

```sh
[bundle exec] fastlane ios ios_release
```

Build, upload, and submit the iOS app to the App Store for a stable tag

### ios macos_release

```sh
[bundle exec] fastlane ios macos_release
```

Build, upload, and submit the macOS app to the Mac App Store for a stable tag

### ios tvos_release

```sh
[bundle exec] fastlane ios tvos_release
```

Build, upload, and submit the tvOS app to the App Store for a stable tag

### ios release_all

```sh
[bundle exec] fastlane ios release_all
```

Build and push new release builds of all Apple platforms to the App Store

### ios provision

```sh
[bundle exec] fastlane ios provision
```

Generate or renew certs and provisioning profiles for every platform. Writes to
the Developer Portal and match storage; requires Apple and GitLab credentials.
Build lanes only ever read what this lane provisions. Pass type:appstore to skip
development profiles, which need at least one registered device per platform (CI
only uses the appstore ones).

---

## Android

### android play_beta

```sh
[bundle exec] fastlane android play_beta
```

Upload the release bundle built by `scripts/androidbuild --release` to a Google
Play testing track (PLAY_TRACK, default: beta, i.e. open testing). Authenticates
with the service account key at SUPPLY_JSON_KEY.

---

This README.md is auto-generated and will be re-generated every time
[_fastlane_](https://fastlane.tools) is run.

More information about _fastlane_ can be found on
[fastlane.tools](https://fastlane.tools).

The documentation of _fastlane_ can be found on
[docs.fastlane.tools](https://docs.fastlane.tools).
