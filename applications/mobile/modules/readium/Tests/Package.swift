// swift-tools-version: 6.2
import PackageDescription

// Headless harness for the mobile app's iOS Readium module.
//
// `Sources/Readium/EPUBView.swift` is a symlink to
// `../ios/EPUBView.swift`, so these tests run the source that ships inside the
// Expo pod rather than a copy of it.
//
// The frameworks that file imports (ExpoModulesCore and the Readium toolkit)
// are replaced by small scriptable stand-ins under `Sources/`, which lets a
// test drive `EPUBView` through an app lifecycle event by event. The
// Readium stand-in models the behaviour of Readium 3.6.0
// `EPUBNavigatorViewController` and cites the upstream file:line it mirrors.
//
//     swift test --package-path applications/mobile/modules/readium/Tests
//
// This package is deliberately *not* referenced by the pod: the podspec globs
// `modules/readium/ios/**`, and `Tests/` sits next to `ios/`.
let package = Package(
    name: "ReadiumModuleTests",
    platforms: [
        .macOS(.v15)
    ],
    targets: [
        .target(name: "UIKit", path: "Sources/UIKit", swiftSettings: [.swiftLanguageMode(.v5)]),
        .target(
            name: "ExpoModulesCore",
            dependencies: ["UIKit"],
            path: "Sources/ExpoModulesCore",
            swiftSettings: [.swiftLanguageMode(.v5)],
        ),
        .target(
            name: "ReadiumShared",
            path: "Sources/ReadiumShared",
            swiftSettings: [.swiftLanguageMode(.v5)],
        ),
        .target(
            name: "ReadiumNavigator",
            dependencies: ["UIKit", "ReadiumShared"],
            path: "Sources/ReadiumNavigator",
            swiftSettings: [.swiftLanguageMode(.v5)],
        ),
        .target(
            name: "ReadiumAdapterGCDWebServer",
            dependencies: ["ReadiumShared"],
            path: "Sources/ReadiumAdapterGCDWebServer",
            swiftSettings: [.swiftLanguageMode(.v5)],
        ),
        .target(
            name: "Readium",
            dependencies: [
                "UIKit",
                "ExpoModulesCore",
                "ReadiumShared",
                "ReadiumNavigator",
                "ReadiumAdapterGCDWebServer",
            ],
            path: "Sources/Readium",
            swiftSettings: [.swiftLanguageMode(.v5)],
        ),
        .testTarget(
            name: "EPUBViewTests",
            dependencies: ["Readium", "ReadiumNavigator", "ReadiumShared", "UIKit"],
            path: "Tests/EPUBViewTests",
            swiftSettings: [.swiftLanguageMode(.v5)],
        ),
    ],
)
